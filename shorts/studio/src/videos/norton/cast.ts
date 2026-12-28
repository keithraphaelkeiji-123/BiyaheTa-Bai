// "Emperor Norton" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { trousers, hatCard, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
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
const {
  T_EMP, T_SAID, T_YES, T_MAJ, T_NAME, T_GOLD, T_BET, T_RICE, T_BOUGHT, T_SHIP, T_CORNER, T_PRICES, T_CRASH, T_LOST,
  T_HANDED, T_LETTER, T_PRINTED, T_ABOL, T_IGNORED, T_DIDNT, T_PARADE, T_EPAU, T_INSPECT, T_WALKS, T_CARS,
  T_REST, T_FED, T_HOME, T_ACCEPT, T_GUARD, T_ARREST, T_LUNACY, T_CHIEF, T_FREE, T_OFFICERS, T_SALUTE, T_ORDER2, T_BRIDGE, T_GOAT,
  T_COLLAPSE, T_DIED, T_FUNERAL, T_1936,
  Ci, Ba, Ca, Rm, EMP1, walk2, walk11, walk12, car13, walk18, walk21, hearse22, ship5, MERCH, DEAL, INSP, ARREST, POST, HILL_TOP, GLYDE, SW, WHARF,
} = TT;
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067", "#a8744e", "#8a5a3a", "#6a4430"];
/** the Emperor: blue uniform, gold epaulettes and buttons, a beaver hat with a plume, a sword, a greying beard */
const NORTON: Outfit = { jacket: "#2a4a8a", pants: "#26304a", boots: "#1e1a1a", hat: "beaver", plume: "#2a9a8a", epaulets: "#e8c040", buttons: "#e8c040", beard: "#a8a296", moustache: "#a8a296", sword: true, build: "stout", skin: SK[1] };
/** Joshua Norton the young merchant (1849-53): a brown frock coat and top hat, a dark moustache */
const YOUNG: Outfit = { jacket: "#6a4a32", pants: "#3a3a42", boots: "#2a2020", hat: "tophat", moustache: "#4a3020", buttons: "#c8a040", skin: SK[1] };
/** broke, 1859: a worn grey coat, a battered top hat, a beard coming in */
const POOR: Outfit = { jacket: "#6e6c66", pants: "#4a4a4a", boots: "#2a2020", hat: "tophat", beard: "#6a5a4a", moustache: "#6a5a4a", skin: SK[1] };
const EDITOR: Outfit = { jacket: "#e8e0cc", pants: "#3a3a42", boots: "#2a2020", hat: "hair", hair: "#5a3a22", apron: "#3f6a8a", moustache: "#3a2a22", buttons: "#5a4a3a", skin: SK[0] } as Outfit;
const CAPTAIN: Outfit = { jacket: "#1e2a4a", pants: "#1e2a4a", boots: "#1a1a1a", hat: "cap", cap: "#1e2a4a", beard: "#3a2a22", moustache: "#3a2a22", buttons: "#e8c040", skin: SK[3], look: { capk: "kepi" } } as Outfit;
const STEVE = (v: number): Outfit => ({ jacket: ["#8a3a2a", "#4a6a8a", "#7a6a3a"][v % 3], pants: "#4a4a5a", boots: "#2a2020", hat: ["cap", "fedora", "hair"][v % 3], cap: "#5a4a3a", hair: "#2a1e1a", skin: SK[(v * 2 + 3) % 7] });
const CLERK: Outfit = { jacket: "#4a4a52", pants: "#3a3a42", boots: "#2a2020", hat: "hair", hair: "#3a2a22", buttons: "#c8c8c8", skin: SK[2] };
const KIDO = (v: number): Outfit => ({ jacket: ["#c8b48a", "#8a3a3a", "#3a5a8a", "#5a7a4a"][v % 4], pants: ["#3a3a42", "#5a4a3a"][v % 2], boots: "#2a2020", hat: "cap", cap: ["#6a3a2a", "#2a3a5a", "#8a2a2a"][v % 3], build: "kid", skin: SK[v % 6] });
const WAITER: Outfit = { jacket: "#1e1e24", pants: "#1e1e24", boots: "#1a1a1a", hat: "hair", hair: "#2a1e1a", moustache: "#2a1e1a", buttons: "#f4f2ea", skin: SK[2] };
const GUARD: Outfit = { jacket: "#2a2a36", pants: "#2a2a36", boots: "#1a1a1a", hat: "fedora", moustache: "#3a2a22", buttons: "#c8c8d0", skin: SK[0] };
const CHIEF: Outfit = { jacket: "#1e2a4a", pants: "#1e2a4a", boots: "#1a1a1a", hat: "cap", cap: "#1e2a4a", moustache: "#5a3a22", buttons: "#e8c040", build: "stout", skin: SK[0], look: { capk: "kepi" } } as Outfit;
const OFFICER = (v: number): Outfit => ({ look: { capk: "kepi" },  jacket: "#1e2a4a", pants: "#1e2a4a", boots: "#1a1a1a", hat: "cap", cap: "#1e2a4a", moustache: v % 2 ? "#3a2a22" : undefined, buttons: "#e8c040", skin: SK[(v * 3) % 7] } as Outfit);
/** Victorian San Franciscans: men in top hats or bowlers, women in bonnets and long dresses */
const CIT = (v: number): Outfit => v % 3 === 1
  ? { jacket: ["#8a3a5a", "#3a5a7a", "#7a5a3a", "#5a7a5a"][v % 4], pants: "#3a3a42", boots: "#2a2020", hat: v % 2 ? "bonnet" : "ladyhat", dress: ["#8a3a5a", "#3a5a7a", "#a8864a", "#5a7a5a", "#7a3a3a"][v % 5], cap: "#c8a040", hair: "#5a3a22", skin: SK[v % 6] }
  : { jacket: ["#3a3a42", "#5a4a3a", "#2a3a4a", "#6a5a4a", "#4a3a3a"][v % 5], pants: ["#2a2a30", "#4a4a4a"][v % 2], boots: "#2a2020", hat: v % 2 ? "tophat" : "fedora", moustache: v % 4 === 0 ? "#3a2a22" : undefined, beard: v % 5 === 2 ? "#5a4a3a" : undefined, skin: SK[(v + 2) % 7] };
const MOURN = (v: number): Outfit => ({ ...CIT(v), jacket: ["#1e1e24", "#2a2a30", "#3a3a40", "#2a2420"][v % 4], dress: ["#1e1e24", "#2a2a30", "#3a2a3a"][v % 3] });
const SENATOR: Outfit = { jacket: "#1e1e24", pants: "#2a2a30", boots: "#1a1a1a", hat: "hair", hair: "#d8d4cc", beard: "#d8d4cc", buttons: "#5a5a60", build: "stout", skin: SK[0] };

// ---- drawings ----
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
/** a horse in profile facing right, 800 x 640 (hooves on y 620), walking (ph = gait phase); a black plume for the hearse */
const horse = (coat: string, mane: string, ph: number, plume = false) => (p: Pen) => {
  const dark = mix(coat, INKC, 0.35), w = Math.PI * 2 * ph;
  const leg = (x: number, y: number, a: number, c: string) => {
    const kx = x + Math.sin(a) * 120, ky = y + Math.cos(a) * 120, b = a > 0 ? a * 0.3 : a * 1.4, fx = kx + Math.sin(b) * 125, fy = ky + Math.cos(b) * 125;
    p.line([[x, y], [kx, ky], [fx, fy]], c, 34); p.ell(fx + 4, fy + 6, 22, 14, "#2a2420", 4);
  };
  p.line([[200, 300], [160, 350 + 14 * Math.sin(w)], [150, 450 + 14 * Math.sin(w + 1)]], mane, 40);
  leg(250, 370, 0.35 * Math.sin(w), dark); leg(500, 370, 0.35 * Math.sin(w + Math.PI), dark);
  p.ell(380, 320, 200, 100, coat, 8);
  leg(280, 380, 0.35 * Math.sin(w + Math.PI), coat); leg(530, 380, 0.35 * Math.sin(w), coat);
  const hx = 650, hy = 150 + 6 * Math.sin(w * 2);
  p.poly([[500, 260], [560, 230], [hx - 10, hy + 10], [hx + 40, hy + 60], [600, 330], [540, 350]], coat, 8);
  p.g.save(); p.g.translate(hx + 20, hy + 30); p.g.rotate(0.5 + 0.05 * Math.sin(w * 2));
  p.ell(30, 20, 90, 42, coat, 8); p.ell(100, 30, 34, 30, mix(coat, "#ffffff", 0.15), 6);
  p.poly([[-40, -20], [-22, -78], [-4, -24]], coat, 6);
  p.ell(10, 2, 13, 13, "#ffffff", 4); p.ell(12, 2, 7, 8, INKC, 0); p.ell(118, 34, 6, 5, INKC, 0);
  p.line([[-10, 30], [60, 52], [120, 40]], "#3a2a1e", 8); // bridle
  if (plume) { for (let i = 0; i < 5; i++) p.line([[-20, -40], [-30 - 14 * i + 6 * Math.sin(w + i), -140 - 10 * i]], "#16141a", 22); }
  p.g.restore();
  for (let i = 0; i < 6; i++) { const u = i / 5; p.line([[520 + 120 * u, 250 - 100 * u], [490 + 120 * u, 270 - 100 * u + 8 * Math.sin(w + i)]], mane, 22); }
  p.line([[420, 240], [470, 230], [520, 250]], "#3a2a1e", 16); // harness
};
const rainDraw = (ph: number) => (p: Pen) => { const g = p.g; g.strokeStyle = "rgba(225,232,245,0.75)"; g.lineCap = "round"; g.lineWidth = 5; for (let i = 0; i < 5; i++) { const x = 20 + i * 40, y = ((i * 137 + ph * 600) % 600); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 18, y + 120); g.stroke(); } };
const gull = (ph: number) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 12, "#f8f8f4"); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 4, "#3a3a44"); };
const pigeon = (ph: number) => (p: Pen) => { const w = 34 * Math.sin(ph * 2 * Math.PI); p.ell(100, 64, 26, 14, "#8a8a98", 4); p.ell(124, 56, 11, 10, "#6a6a7a", 3); p.poly([[132, 56], [146, 59], [132, 62]], "#d8a040", 2); p.stroke([[30, 64 - w], [80, 62], [100, 64], [120, 62], [170, 64 - w]], 14, "#9a9aa8"); };
/** the Stars and Stripes rippling, 480 x 300 */
const flagDraw = (ph: number) => (p: Pen) => {
  const g = p.g, wav = (x: number) => 12 * Math.sin(x / 70 + ph * Math.PI * 2) * (x / 480);
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f2ea" : "#c8282a"; g.beginPath(); for (let x = 0; x <= 480; x += 20) g.lineTo(x, 20 + i * 20 + wav(x)); for (let x = 480; x >= 0; x -= 20) g.lineTo(x, 40 + i * 20 + wav(x)); g.fill(); }
  g.fillStyle = "#1e2e6a"; g.beginPath(); for (let x = 0; x <= 200; x += 20) g.lineTo(x, 20 + wav(x)); for (let x = 200; x >= 0; x -= 20) g.lineTo(x, 160 + wav(x)); g.fill();
  g.fillStyle = "#f4f2ea"; for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { const x = 16 + c * 27, y = 34 + r * 26 + wav(x); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  g.strokeStyle = INKC; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= 480; x += 20) g.lineTo(x, 20 + wav(x)); for (let x = 480; x >= 0; x -= 20) g.lineTo(x, 280 + wav(x)); g.closePath(); g.stroke();
};
/** a sheet of paper with ruled text, a title, a signature (portrait) */
const sheet = (w: number, h: number, bg: string, draw: (p: Pen) => void) => (p: Pen) => {
  p.poly([[8, 8], [w - 8, 6], [w - 6, h - 8], [6, h - 6]], bg, 6);
  draw(p);
};
const rules = (p: Pen, x0: number, x1: number, y0: number, n: number, gap: number, c = "#9a9080") => { for (let i = 0; i < n; i++) p.stroke([[x0, y0 + i * gap], [x1 - (i % 3) * 30, y0 + i * gap]], 4, c); };
const signature = (p: Pen, x: number, y: number, s = 1) => { const pts: [number, number][] = []; for (let i = 0; i < 30; i++) { const u = i / 29; pts.push([x + u * 220 * s, y - 20 * s * Math.sin(u * 16) - 8 * s * Math.cos(u * 6)]); } p.stroke(pts, 5 * s, "#1a1a3a"); };
/** the price board's chalk, 900 x 510: RICE per pound 36 cents, then struck out and 3 cents (k 0..1) */
const priceDraw = (k: number) => (p: Pen) => {
  label(p, "RICE", 450, 80, 110, "#f4f2ea", "serif"); label(p, "PER POUND", 450, 165, 52, "#d8dcd0", "serif");
  label(p, "36¢", k > 0 ? 300 : 450, 330, 190, "#f4f2ea", "serif", 380);
  if (k > 0) { const L = Math.min(1, k * 2.5); p.stroke([[160, 360], [160 + 290 * L, 300]], 16, "#e8f0f0"); p.stroke([[160, 300], [160 + 290 * L, 360]], 16, "#e8f0f0"); }
  if (k > 0.35) label(p, "3¢", 680, 330, 200, "#f0a090", "serif", 260);
};
/** the Bulletin, Sept. 17, 1859, with the proclamation; 800 x 1060 */
const bulletin = sheet(800, 1060, "#f2ecdc", (p) => {
  label(p, "DAILY EVENING BULLETIN", 400, 80, 66, "#1e1a1a", "serif", 720);
  p.stroke([[40, 125], [760, 125]], 5, "#1e1a1a"); label(p, "SAN FRANCISCO, SEPTEMBER 17, 1859", 400, 150, 26, "#3a3030", "serif", 700); p.stroke([[40, 172], [760, 172]], 3, "#1e1a1a");
  label(p, "PROCLAMATION", 400, 250, 70, "#1e1a1a", "serif", 700);
  label(p, "“I, JOSHUA NORTON,", 400, 340, 44, "#2a2420", "serif", 700); label(p, "declare and proclaim myself", 400, 395, 40, "#2a2420", "serif", 700);
  label(p, "EMPEROR", 400, 500, 120, "#1e1a1a", "serif", 700); label(p, "OF THESE U.S.”", 400, 600, 64, "#1e1a1a", "serif", 700);
  label(p, "NORTON I.", 560, 690, 40, "#2a2420", "serif", 300);
  for (const c of [0, 1]) rules(p, 60 + c * 360, 380 + c * 360, 760, 8, 34, "#8a8270");
});
/** the decree of Oct. 12, 1859; 700 x 900 */
const decree = sheet(700, 900, "#f6efda", (p) => {
  label(p, "DECREE", 350, 100, 96, "#2a1e1a", "serif", 600);
  rules(p, 80, 620, 200, 4, 40);
  label(p, "We do hereby", 350, 400, 52, "#2a1e1a", "serif", 600); label(p, "ABOLISH CONGRESS", 350, 480, 64, "#2a1e1a", "serif", 600);
  rules(p, 80, 620, 570, 3, 40); signature(p, 380, 760, 1); label(p, "NORTON I.", 490, 820, 40, "#2a1e1a", "serif", 300);
});
/** an imperial banknote, 1000 x 560 */
const banknote = (p: Pen) => {
  p.poly([[6, 6], [994, 6], [994, 554], [6, 554]], "#efe8cc", 6);
  p.g.strokeStyle = "#3a6a4a"; p.g.lineWidth = 16; p.g.strokeRect(30, 30, 940, 500); p.g.lineWidth = 4; p.g.strokeRect(56, 56, 888, 448);
  label(p, "THE IMPERIAL GOVERNMENT OF", 500, 120, 44, "#2a3a2a", "serif", 640); label(p, "NORTON I", 500, 200, 92, "#1e2a1e", "serif", 760);
  label(p, "promises to pay the holder", 500, 280, 34, "#3a3a2a", "serif", 700);
  label(p, "FIFTY CENTS", 500, 360, 84, "#5a2a1e", "serif", 760); label(p, "in 1880, with interest at 5 per cent", 500, 430, 32, "#3a3a2a", "serif", 700);
  for (const [x, y] of [[110, 110], [890, 110], [110, 450], [890, 450]] as const) { p.ell(x, y, 46, 46, "#d8c890", 4); label(p, "50", x, y + 2, 44, "#3a6a4a", "serif", 80); }
  signature(p, 640, 490, 0.8);
};
/** the 1872 bridge proclamation with a sketch; 700 x 900 */
const bridgeDecree = sheet(700, 900, "#f6efda", (p) => {
  label(p, "PROCLAMATION", 350, 90, 74, "#2a1e1a", "serif", 620); label(p, "1872", 350, 160, 46, "#5a3a2a", "serif", 300);
  label(p, "A BRIDGE shall be built", 350, 250, 46, "#2a1e1a", "serif", 620); label(p, "from Oakland Point", 350, 310, 40, "#2a1e1a", "serif", 620); label(p, "via GOAT ISLAND", 350, 372, 52, "#2a1e1a", "serif", 620);
  const g = p.g; g.strokeStyle = "#2a3a5a"; g.lineWidth = 6; g.beginPath(); g.moveTo(70, 620); g.lineTo(630, 620); g.stroke();
  for (const x of [190, 350, 510]) { g.beginPath(); g.moveTo(x, 520); g.lineTo(x, 660); g.stroke(); }
  for (const [a, b] of [[70, 190], [190, 350], [350, 510], [510, 630]] as const) { g.beginPath(); g.moveTo(a, a === 70 ? 615 : 525); g.quadraticCurveTo((a + b) / 2, 640, b, b === 630 ? 615 : 525); g.stroke(); }
  g.strokeStyle = "#5a8aaa"; g.lineWidth = 4; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(60 + i * 100, 690); g.quadraticCurveTo(90 + i * 100, 680, 120 + i * 100, 690); g.stroke(); }
  signature(p, 380, 790, 1); label(p, "NORTON I.", 490, 850, 40, "#2a1e1a", "serif", 300);
});
/** the Emperor's beaver hat with its plume, 320 x 280 (brim on y 230) */
const hatDraw = (ph: number) => (p: Pen) => {
  p.poly([[96, 60], [224, 60], [236, 214], [84, 214]], "#3a3036", 7);
  p.poly([[86, 186], [234, 186], [236, 212], [84, 212]], "#c8a040", 4);
  p.ell(160, 224, 120, 22, "#2e282c", 7);
  p.line([[120, 190], [70 + 6 * Math.sin(ph * 6.28), 90], [110, 20], [190, 30 + 6 * Math.sin(ph * 6.28 + 1)]], "#2a9a8a", 26);
  p.line([[120, 190], [70 + 6 * Math.sin(ph * 6.28), 90], [110, 20], [190, 30 + 6 * Math.sin(ph * 6.28 + 1)]], "#5ac0a8", 8);
  p.ell(190, 32, 14, 12, "#e8c040", 4); p.ell(190, 32, 6, 5, "#1e4a8a", 0);
};
/** a black horse with a plume, seen from the front, 420 x 900 (feet on y 890) */
const horseFront = (ph: number) => (p: Pen) => { const s = Math.sin(ph * 6.283), c = "#3a3448", d = "#241f30";
  for (const q of [-1, 1]) { const up = 34 * Math.max(0, q * s); p.line([[210 + q * 62, 560], [210 + q * 60, 720 - up], [210 + q * 56, 868 - up]], d, 44); p.ell(210 + q * 56, 872 - up, 34, 18, "#15121c", 8); }
  p.ell(210, 500, 118, 150, c, 13); p.line([[210, 440], [210 + 6 * s, 300]], c, 120);
  for (const q of [-1, 1]) p.poly([[210 + q * 26, 206], [210 + q * 66, 130], [210 + q * 74, 226]], c, 11);
  p.poly([[138, 200], [282, 200], [262, 390], [250, 440], [170, 440], [158, 390]], c, 13); p.ell(210, 424, 56, 42, "#5a5268", 11); for (const q of [-1, 1]) { p.ell(210 + q * 22, 424, 9, 12, "#15121c", 0); p.ell(210 + q * 46, 280, 24, 26, "#ffffff", 8); p.ell(210 + q * 42, 286, 9, 11, "#15121c", 0); }
  p.stroke([[150, 350], [270, 350]], 11, "#e8c040"); p.ell(210, 520, 90, 26, "#15121c", 8);
  p.ell(210 + 8 * s, 96, 40, 66, "#5a4a8a", 12); p.ell(196 + 8 * s, 80, 10, 26, "#8a78c0", 0); };
const motionL = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 14 * (i % 2), 30 + i * 46], [280 - 40 * (i % 2), 30 + i * 46]], 9, "#f4f0e4"); };
const sparkle = (k: number) => (p: Pen) => { const r = 120 * (0.6 + 0.4 * Math.sin(k * Math.PI)); p.poly([[150, 150 - r], [168, 132], [150 + r, 150], [168, 168], [150, 150 + r], [132, 168], [150 - r, 150], [132, 132]], "#fff6c0", 6); };
const coins = (p: Pen) => { for (const [x, y] of [[60, 60], [120, 80], [90, 120]] as const) { p.ell(x, y, 34, 34, "#e0b440", 5); p.ell(x, y, 22, 22, "#f0cc60", 0); } };
const plateFood = (p: Pen) => { p.ell(150, 150, 140, 140, "#f8f6f0", 6); p.ell(150, 150, 100, 100, "#efeae0", 0); p.ell(120, 130, 50, 36, "#a85a32", 4); p.ell(190, 170, 36, 28, "#e8c860", 4); p.ell(150, 200, 30, 20, "#5a8a3a", 3); };

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => { const dd = Math.hypot(cam.pos.x - g.at[0], cam.pos.z - g.at[2]); if (dd < 1.0) return; put(cam, out, t, g); };
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, mode: "march" | "stroll" = "stroll", fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    if (Math.hypot(cam.pos.x - x, cam.pos.z - z) < 1.0) return;
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, fo, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else put(cam, out, t, { i, o, key, at, fo: { mode, phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, ...fo }, blob: false });
    blob(out, x, y, z, 1);
  };
  const profile = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, extra: Partial<SideOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    if (Math.hypot(cam.pos.x - x, cam.pos.z - z) < 1.0) return;
    out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "stand", expr, blink: lidAt(t, i), ...extra }, 1));
    blob(out, x, y, z, 1);
  };
  const near = (at: V3, up: number, side: number, fwd = 0.08): V3 => {
    const dx = cam.pos.x - at[0], dz = cam.pos.z - at[2], n = Math.hypot(dx, dz) || 1;
    return [at[0] + (dx / n) * fwd + cam.right.x * side, at[1] + up, at[2] + (dz / n) * fwd + cam.right.z * side];
  };
  const flyers = (cx: number, cy: number, cz: number, n = 3, r = 9, kind: "gull" | "pigeon" = "gull", sc = 0.9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `${kind}${ph}`, 200, 120, kind === "gull" ? gull(ph) : pigeon(ph), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sc, sc * 0.6); } };
  /** a burst of pigeons taking off from (x, z) at t0 */
  const pigeonsUp = (x: number, y: number, z: number, t0: number, n = 7, a0 = 0, spread = Math.PI * 2) => { if (t < t0) return; const u = t - t0; for (let k = 0; k < n; k++) { const a = a0 + hh(k, 61) * spread, ph = PH(t + k * 0.17, 4, 6); card(out, `pigeon${ph}`, 200, 120, pigeon(ph), [x + Math.cos(a) * (0.6 + 2.2 * u), y + 0.3 + u * (2.4 + 1.2 * hh(k, 62)), z + Math.sin(a) * (0.6 + 2.2 * u)], 0.42, 0.25); } };
  const rain = (k: number) => {
    if (k < 0.55) return;
    const fwd = new THREE.Vector3(-cam.right.z, 0, cam.right.x);
    const n = Math.round(46 * k);
    for (let i = 0; i < n; i++) { const d = 3 + 11 * hh(i, 41), sx = (hh(i, 42) - 0.5) * d * 1.3, ph = PH(t + hh(i, 43), 1.6, 8);
      card(out, `rain${ph}`, 200, 600, rainDraw(ph), [cam.pos.x + fwd.x * d + cam.right.x * sx, cam.pos.y - 1 + 4 * hh(i, 44), cam.pos.z + fwd.z * d + cam.right.z * sx], 0.5 + 0.05 * d, 1.5 + 0.15 * d, { soft: true }); }
  };
  /** a horse card walking along z (dir -1 / +1), seen side-on from -x */
  const horseAt = (key: string, at: V3, dir: number, coat: string, mane: string, plume = false, rate = 1.6) => {
    const ph = PH(t, rate, 8);
    card(out, `${key}${ph}`, 800, 640, horse(coat, mane, ph, plume), [at[0], at[1] + 1.04, at[2]], dir > 0 ? 2.6 : -2.6, 2.08, { yaw: -Math.PI / 2 });
    blob(out, at[0], at[1], at[2] - 0.6 * dir, 1.6); blob(out, at[0], at[1], at[2] + 0.6 * dir, 1.6);
  };
  const flat = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, h2: number, rot = 0) => card(out, key, cw, ch, draw, at, w, h2, { flat: true, rot });
  rain(s.storm ?? 0);

  const walk22 = (m: number) => q((t * 1.0 + 0.13 * m) % 1, 24);
  switch (id) {
    case 1: {
      // hook: low under the Emperor as he throws up his arm; the flag ripples over the street, pigeons burst off the walk
      const [x, y, z] = EMP1;
      P({ i: 1, o: NORTON, key: "emp", at: EMP1, fo: stand(ex<Expr>(t, [0, "stern"], [T_EMP - 0.2, "proud"], [T_YES, "grin"]), { wave: t > T_EMP - 0.25 ? 1 : undefined, prop: t > T_EMP - 0.25 ? undefined : "cane", headTilt: -0.06 + 0.03 * Math.sin(t * 2) }) });
      pigeonsUp(x + 0.5, y, z - 0.5, T_EMP - 0.1, 8, -Math.PI / 2 - 0.5, 1.4); // fan out up the street, away from the lens (QA: one crossed the camera)
      card(out, `flag${PH(t, 1.5, 8)}`, 480, 300, flagDraw(PH(t, 1.5, 8)), Ci(-6.9, 7.6, 9.6), 1.9, 1.2, { yaw: Math.PI / 2 });
      // behind him on the walk: a gentleman lifts his newspaper and bows, a lady curtsies with her basket on "yes, Your Majesty"
      P({ i: 20, o: CIT(0), key: "c0", at: Ci(-8.3, SW, 9.6), fo: stand(ex<Expr>(t, [0, "neutral"], [T_SAID, "smile"]), { prop: "paper", headTilt: t > T_SAID ? 0.22 : 0, tilt: t > T_SAID ? 0.06 : 0 }) });
      P({ i: 21, o: CIT(1), key: "c1", at: Ci(-8.33, SW, 9.0), fo: stand(ex<Expr>(t, [0, "neutral"], [T_YES, "smile_closed"]), { prop: "basket", headTilt: t > T_YES ? 0.18 : 0, lift: t > T_YES ? -0.05 : 0 }) });
      break;
    }
    case 2: {
      // the city bows: he strolls up the middle of the street; both walks bow, a newsboy waves his paper
      walker(1, NORTON, "emp", walk2(t), 0, 1, ex<Expr>(t, [0, "proud"], [T_MAJ, "grin"]), 1.5, "stroll", { prop: "cane" });
      const bows = (k: number, at: V3, prop: FrontOpts["prop"], t0: number) => P({ i: 30 + k, o: CIT(k), key: `c${k % 9}`, at, fo: stand(ex<Expr>(t, [0, "neutral"], [t0, "smile"]), { prop, headTilt: t > t0 ? 0.2 : 0.03 * Math.sin(t * 2 + k), tilt: t > t0 ? 0.05 : 0 }) });
      bows(0, Ci(-7.1, SW, 16.5), "paper", T_YES); bows(1, Ci(-7.6, SW, 13.2), "basket", T_YES + 0.1); bows(2, Ci(-7.0, SW, 10.0), "cane", T_MAJ); bows(3, Ci(7.2, SW, 17.0), "bag", T_YES + 0.05); bows(4, Ci(7.6, SW, 12.6), "cane", T_MAJ); bows(5, Ci(7.0, SW, 9.4), "basket", T_MAJ + 0.1);
      P({ i: 40, o: KIDO(0), key: "k0", at: Ci(6.6, SW, 20.4), fo: stand(ex<Expr>(t, [0, "grin"], [T_MAJ, "laugh"]), { prop: "paperUp", headTilt: 0.05 * Math.sin(t * 5) }) });
      flyers(0, 14, 6, 4, 8, "pigeon", 0.5);
      break;
    }
    case 3: {
      // 1849: the young merchant on his wharf flips a gold coin, then waves at his stacks of rice; stevedores carry sacks
      const at = Ba(MERCH[0], MERCH[1], MERCH[2] - 0.4);
      P({ i: 1, o: YOUNG, key: "young", at, fo: stand(ex<Expr>(t, [0, "smile"], [T_GOLD, "grin"], [T_BET, "proud"], [T_RICE, "laugh"]), { prop: t < T_GOLD - 0.2 ? "bag" : t < T_BET - 0.1 ? "coinUp" : "point", headTilt: 0.04 * Math.sin(t * 2.2) }) });
      for (let k = 0; k < 2; k++) { const u = ((t - 8.3) * 0.5 + k * 0.5) % 1; walker(50 + k, STEVE(k), `sv${k}`, Ba(-3.0 + 0.5 * k, WHARF.y, lerp(12.5, 2, u)), 0, -1, k ? "stern" : "neutral", 1.5, "stroll", { prop: "sack" }); }
      P({ i: 52, o: CLERK, key: "clerk", at: Ba(-3.0, WHARF.y, 6.4), fo: stand("neutral", { prop: "paper", headTilt: 0.12 }) });
      flyers(Ba(0, 0, 0)[0] + 2, 12, 14, 3, 8);
      break;
    }
    case 4: {
      // the rice deal: profiles at the gangway, a long handshake with the Glyde's captain; sacks swing aboard behind
      veh("ship", "#1e1e24", Ba(GLYDE[0], 0, GLYDE[2]), 0, { roll: 0.01 * Math.sin(t * 0.8) });
      const shake = smooth((t - (T_BOUGHT - 0.3)) / 0.4) * (1 - smooth((t - (T_SHIP + 0.6)) / 0.4)), pump = 0.06 * Math.sin(t * 14) * shake;
      profile(1, YOUNG, "young", Ba(DEAL[0] - 0.42, WHARF.y, DEAL[2] + 0.33), 0.79, -0.61, ex<Expr>(t, [0, "smile"], [T_BOUGHT, "grin"], [T_CORNER, "proud"]), { mode: "push", pose: q(shake + pump, 24) });
      profile(60, CAPTAIN, "capt", Ba(DEAL[0] + 0.5, WHARF.y, DEAL[2] - 0.38), -0.79, 0.61, ex<Expr>(t, [0, "neutral"], [T_BOUGHT, "smile"]), { mode: "push", pose: q(shake - pump, 24) });
      walker(61, STEVE(1), "sv1", Ba(lerp(-1.6, 2.6, ((t - 13.3) * 0.3) % 1), WHARF.y, 33.4), 1, 0, "stern", 1.5, "stroll", { prop: "sack" });
      P({ i: 62, o: STEVE(2), key: "sv2", at: Ba(-3.0, WHARF.y, 35.6), fo: stand("neutral", { prop: "sack", headTilt: 0.05 * Math.sin(t * 3) }) });
      flyers(Ba(0, 0, 0)[0] + 6, 22, 36, 3, 10);
      break;
    }
    case 5: {
      // more rice ships sail in, sails full, gulls wheeling over them
      for (let k = 0; k < 3; k++) veh("shipSail", ["#1e1e24", "#3a2a22", "#2a3a4a"][k], ship5(k, t), Math.PI, { roll: 0.02 * Math.sin(t * 0.9 + k), pitch: 0.01 * Math.sin(t * 1.1 + k) });
      const c0 = cam.pos; flyers(c0.x + 18, c0.y + 7, c0.z + 26, 4, 6);
      break;
    }
    case 6: {
      // the price board: the clerk strikes 36 cents and chalks 3; close on the merchant as it lands
      const o = Rm(0, 0, 0, 0), k = clamp01((t - (T_CRASH - 0.1)) / 0.5);
      card(out, `price${q(k, 10)}`, 900, 510, priceDraw(q(k, 10)), [o[0] - 0.62, 2.25, -3.85 + o[2]], 1.95, 1.105, { yaw: 0 });
      if (t > T_CRASH - 0.1 && t < T_CRASH + 0.6) card(out, `puff${PH(t, 3, 6)}`, 300, 300, (p) => fxPuff(p, PH(t, 3, 6)), [o[0] - 0.1, 2.3, -3.75 + o[2]], 0.5, 0.6, { soft: true });
      P({ i: 70, o: CLERK, key: "clerk", at: Rm(0, -1.0, 0, -3.4), fo: stand(ex<Expr>(t, [0, "neutral"], [T_CRASH, "stern"]), { prop: "chalk", headTilt: -0.05 }) });
      P({ i: 1, o: YOUNG, key: "young", at: Rm(0, 0.42, 0, -2.9), fo: stand(ex<Expr>(t, [0, "nervous"], [T_CRASH, "shock"], [T_LOST, "sad"]), { prop: t < T_LOST ? "paper" : undefined, headTilt: t > T_LOST ? 0.2 : 0, tilt: t > T_LOST ? -0.05 : 0 }) });
      if (t > T_LOST - 0.05 && t < T_LOST + 0.9) { const u = (t - T_LOST + 0.05) / 0.95; card(out, "dropPaper", 400, 500, sheet(400, 500, "#fbf6e6", (p) => rules(p, 40, 360, 80, 9, 44)), Rm(0, 0.72 + 0.2 * u, 1.3 - 1.2 * u * u, -2.7), 0.24, 0.3, { rot: 2.4 * u }); }
      break;
    }
    case 7: {
      // seven years later, broke: he slides a letter across the newspaper counter; the editor takes it and reads
      const reach = smooth((t - (T_HANDED - 0.3)) / 0.35) * (1 - smooth((t - (T_LETTER - 0.2)) / 0.4));
      profile(1, POOR, "poor", Rm(1, -0.56, 0, 0.35), 1, 0, ex<Expr>(t, [0, "stern"], [T_HANDED, "proud"]), { mode: "push", pose: q(reach, 24) });
      const reading = t > T_LETTER;
      if (!reading) profile(80, EDITOR, "ed", Rm(1, 0.56, 0, 0.15), -1, 0, ex<Expr>(t, [0, "neutral"], [T_HANDED + 0.4, "smile"]), { mode: "push", pose: q(smooth((t - T_HANDED) / 0.4) * (1 - smooth((t - T_LETTER + 0.1) / 0.2)), 24) });
      else P({ i: 80, o: EDITOR, key: "ed", at: Rm(1, 0.5, 0, 0.15), fo: stand(ex<Expr>(t, [0, "dazed"], [T_LETTER + 0.5, "shock"]), { prop: "letter", headTilt: 0.12 }) });
      if (!reading) { const u = smooth((t - T_HANDED - 0.1) / 0.9), a = Rm(1, -0.3, 1.06, 0.32), b2 = Rm(1, 0.35, 1.06, 0.18); if (t > T_HANDED - 0.4) card(out, "letter", 300, 220, sheet(300, 220, "#fbf6e6", (p) => { p.stroke([[20, 20], [150, 120], [280, 20]], 6, "#9a8a70"); p.ell(150, 118, 16, 16, "#b8282e", 3); }), lerp3v(a, b2, u), 0.24, 0.17); }
      break;
    }
    case 8: {
      // the press: the proclamation on the bed, then the editor holds up the printed sheet and roars; the apprentice inks
      const bed = Rm(1, -1.85, 0.945, -2.36);
      flat("bulletin", 800, 1060, bulletin, bed, 0.48, 0.636);
      if (t > 27.3) {
        P({ i: 80, o: EDITOR, key: "ed", at: Rm(1, -0.95, 0, -2.2), fo: stand(ex<Expr>(t, [0, "grin"], [T_PRINTED - 0.1, "laugh"]), { prop: "hold", tilt: 0.04 * Math.sin(t * 9), headTilt: 0.06 * Math.sin(t * 9) }) });
        card(out, "bulletinUp", 800, 1060, bulletin, near(Rm(1, -0.95, 0, -2.2), 1.32, 0.0, 0.34), 0.42, 0.56);
        P({ i: 81, o: KIDO(1), key: "k1", at: Rm(1, -0.05, 0, -3.0), fo: stand(ex<Expr>(t, [0, "smile"], [T_PRINTED, "laugh"]), { prop: "brushUp", headTilt: 0.08 * Math.sin(t * 8) }) });
      }
      break;
    }
    case 9: {
      // the decree: at his desk in uniform he signs, then stamps it; ABOLISHED lands with a thump
      const stampDown = t > T_ABOL - 0.12 && t < T_ABOL + 0.35;
      P({ i: 1, o: NORTON, key: "emp", at: Rm(0, 2.25, 0, 0.5), fo: { mode: "sit", expr: ex<Expr>(t, [0, "stern"], [T_ABOL, "proud"]), prop: stampDown ? "gavelDown" : t < T_ABOL - 0.5 ? "letter" : "gavelUp", headTilt: 0.12, blink: lidAt(t, 1) } });
      flat("decree", 700, 900, decree, Rm(0, 2.2, 0.816, 1.38), 0.36, 0.46, 0.06);
      if (t > T_ABOL) { const sc = pop(t, T_ABOL); flat("stampAb", 900, 300, stampMark("ABOLISHED"), Rm(0, 2.22, 0.822, 1.44), 0.3 * sc, 0.1 * sc, -0.18); }
      break;
    }
    case 10: {
      // the Capitol shrugs it off: his decree tumbles away across the lawn in the wind
      const u = (t - 31.2) / 1.4;
      card(out, "decreeFly", 700, 900, sheet(700, 900, "#f2ecdc", (p) => rules(p, 70, 630, 120, 14, 50)), Ca(-15.2 + 3.2 * u, 2.4 + 1.2 * Math.sin(u * 4), 64 - 2.5 * u), 0.5, 0.64, { rot: 0.6 + 3.2 * u });
      for (let k = 0; k < 4; k++) walker(90 + k, SENATOR, "sen", Ca(-6 + 3 * k, 2.0 - 0.4 * (k % 2), 17.4 + 0.6 * (k % 2)), 1, 0, "stern", 1.2, "stroll", { prop: "paper" });
      break;
    }
    case 11: {
      // San Francisco didn't: a gentleman bows low, a lady curtsies, a shopkeeper waves his broom as the Emperor passes
      walker(1, NORTON, "emp", walk11(t), 0, 1, ex<Expr>(t, [0, "proud"], [T_DIDNT, "grin"]), 1.5, "stroll", { prop: "cane" });
      P({ i: 22, o: CIT(3), key: "c3", at: Ci(-8.15, SW, 20.6), fo: stand(ex<Expr>(t, [0, "smile"], [T_DIDNT - 0.3, "smile_closed"]), { prop: "cane", headTilt: t > T_DIDNT - 0.3 ? 0.26 : 0, tilt: t > T_DIDNT - 0.3 ? 0.08 : 0 }) });
      P({ i: 23, o: CIT(4), key: "c4", at: Ci(-8.3, SW, 18.9), fo: stand(ex<Expr>(t, [0, "smile"], [T_DIDNT, "smile_closed"]), { prop: "basket", headTilt: t > T_DIDNT ? 0.2 : 0, lift: t > T_DIDNT ? -0.06 : 0 }) });
      P({ i: 24, o: { ...CLERK, jacket: "#f0e8d8", sash: "#f4f2ea" }, key: "shop", at: Ci(-8.1, SW, 15.4), fo: stand("grin", { prop: "brushUp", headTilt: 0.06 * Math.sin(t * 6) }) });
      break;
    }
    case 12: {
      // the parade: he marches in profile past the shops, children drumming behind him; the camera closes on the gold
      const p0 = walk12(t);
      walker(1, NORTON, "emp", p0, 0, 1, ex<Expr>(t, [0, "proud"], [T_EPAU, "grin"]), 1.7, "march");
      for (let k = 0; k < 3; k++) { const at: V3 = [p0[0] + 0.15 * (k % 2), p0[1], p0[2] - 1.25 - 0.95 * k]; walker(41 + k, KIDO(k + 1), `k${k + 1}`, at, 0, 1, k ? "grin" : "laugh", 1.7, "march");
        if (k === 0) card(out, "drum", 300, 300, fxDrum, near(at, 0.75, 0, 0.25), 0.36, 0.36); }
      P({ i: 25, o: CIT(6), key: "c6", at: Ci(-8.1, SW, 30.6), fo: stand(ex<Expr>(t, [0, "smile"], [T_UNI(), "laugh"]), { wave: 0.6 + 0.3 * Math.sin(t * 6), headTilt: 0.06 }) });
      break;
    }
    case 13: {
      // inspecting: he taps a plank with his cane, then turns to inspect the horsecar rolling past behind him
      const tap = t > T_WALKS - 0.1 && t < T_WALKS + 0.6 ? 0.12 * Math.abs(Math.sin((t - T_WALKS) * 12)) : 0;
      P({ i: 1, o: NORTON, key: "emp", at: INSP, fo: stand(ex<Expr>(t, [0, "stern"], [T_WALKS, "stern"], [T_CARS, "stern"]), { prop: t < T_CARS - 0.1 ? "cane" : "point", headTilt: t < T_CARS - 0.1 ? 0.22 + tap : 0, tilt: t < T_CARS - 0.1 ? -0.06 : 0.02 }) });
      const c = car13(t);
      veh("horsecar", "#d8a840", c, Math.PI);
      horseAt("hcH", [c[0], 0, c[2] - 4.7], -1, "#7a4a2a", "#2a1a12", false, 1.7);
      P({ i: 26, o: { ...STEVE(0), hat: "cap" }, key: "drv", at: [c[0] - 0.2, 0.6, c[2] - 2.6], fo: stand("smile", { prop: "hold" }), blob: false });
      P({ i: 27, o: CIT(5), key: "c5", at: Ci(-8.0, SW, 35.4), fo: stand("neutral", { prop: "paper", headTilt: 0.1 }) });
      break;
    }
    case 14: {
      // the restaurant: a waiter serves the Emperor with a bow; other diners eat behind
      P({ i: 1, o: NORTON, key: "emp", at: Rm(2, -0.35, 0, -0.95), fo: { mode: "sit", expr: ex<Expr>(t, [0, "proud"], [T_FED, "grin"]), prop: "cup", blink: lidAt(t, 1) } });
      const served = t > T_FED + 0.2;
      P({ i: 100, o: WAITER, key: "waiter", at: Rm(2, 0.85, 0, -0.5), fo: stand(ex<Expr>(t, [0, "smile"], [T_FED, "smile_closed"]), { prop: served ? undefined : "plate", headTilt: t > T_FED ? 0.18 : 0.04, tilt: t > T_FED ? 0.05 : 0 }) });
      if (served) flat("plateF", 300, 300, plateFood, Rm(2, -0.15, 0.785, -0.5), 0.3, 0.3);
      for (const [k, x, z] of [[0, -2.6, -3.2], [1, 2.4, -3.4], [2, -3.2, 1.2]] as const) P({ i: 101 + k, o: CIT(k + 2), key: `c${(k + 2) % 9}`, at: Rm(2, x, 0, z), fo: { mode: "sit", expr: k === 1 ? "laugh" : "smile", prop: k === 2 ? "paper" : "cup", blink: lidAt(t, 101 + k) } });
      break;
    }
    case 15: {
      // macro: his imperial note on the tablecloth beside the plate; on "accepted" a hand-drawn slide takes it away
      const u = smooth((t - (T_ACCEPT + 0.05)) / 0.5);
      flat("plateF", 300, 300, plateFood, Rm(2, 0.24, 0.785, -0.28), 0.3, 0.3);
      flat("note", 1000, 560, banknote, Rm(2, 0.02 + 0.05 * u, 0.79, 0.0 - 0.02 * u), 0.27, 0.151, -0.08 + 0.12 * u);
      if (u > 0.4) flat("coins", 200, 180, coins, Rm(2, -0.02, 0.8, 0.17), 0.12, 0.108);
      break;
    }
    case 16: {
      // night under the gas lamp: a patrol guard grabs the Emperor's arm; he draws himself up, outraged
      const at = Ci(-7.4, SW, 59.0), grab = smooth((t - (T_ARREST - 0.25)) / 0.3);
      P({ i: 1, o: NORTON, key: "emp", at, fo: stand(ex<Expr>(t, [0, "proud"], [T_ARREST, "shock"], [T_LUNACY, "angry"]), { prop: "cane", headTilt: t > T_LUNACY ? -0.1 : 0, tilt: grab * 0.06 }) });
      const gx = lerp(-5.6, -6.7, smooth((t - (T_GUARD - 0.6)) / 0.6)), gz = lerp(57.6, 58.45, smooth((t - (T_GUARD - 0.6)) / 0.6));
      profile(110, GUARD, "guard", Ci(gx, SW, gz), -0.78, 0.62, ex<Expr>(t, [0, "stern"], [T_ARREST, "angry"]), { mode: "push", pose: q(grab, 24) });
      if (t > T_ARREST && t < T_ARREST + 0.35) card(out, "grabL", 300, 220, motionL, near(at, 1.3, 0.3, 0.3), 0.36, 0.25, { soft: true });
      break;
    }
    case 17: {
      // the cell: he waits with dignity on the bench; the chief swings the door open, cap in hand, keys jangling
      const up = t > T_FREE + 0.35;
      P({ i: 1, o: NORTON, key: "emp", at: Rm(3, 3.0, 0, 2.3), fo: up ? stand("proud", { prop: "cane", headTilt: -0.06 }) : { mode: "sit", expr: ex<Expr>(t, [0, "stern"], [T_CHIEF, "proud"]), blink: lidAt(t, 1) } });
      P({ i: 111, o: CHIEF, key: "chief", at: Rm(3, 0.4, 0, 1.6), fo: stand(ex<Expr>(t, [0, "nervous"], [T_FREE, "smile"]), { prop: t < T_FREE ? "keys" : undefined, wave: t > T_FREE + 0.2 ? 0.2 : undefined, headTilt: t > T_FREE ? 0.16 : 0.05 }) });
      break;
    }
    case 18: {
      // low hero: a line of officers snaps a salute as the Emperor strolls past and returns it
      walker(1, NORTON, "emp", walk18(t), 0, 1, ex<Expr>(t, [0, "proud"], [T_SALUTE, "grin"]), 1.5, "stroll", { prop: "cane" });
      for (let k = 0; k < 3; k++) { const t0 = T_SALUTE - 0.1 + 0.12 * k; P({ i: 120 + k, o: OFFICER(k), key: `off${k}`, at: Ci(-8.05, SW, 53.4 + 1.3 * k), fo: stand(ex<Expr>(t, [0, "stern"], [t0, "proud"]), { wave: t > t0 ? 0 : undefined, headTilt: t > t0 ? -0.04 : 0 }) }); }
      break;
    }
    case 19: {
      // the bridge decree in his hands on the hill over the bay; the wind tugs the paper
      const at = h3(HILL_TOP, 0.35, 0, 1.75);
      P({ i: 1, o: NORTON, key: "emp", at: Ba(at[0], at[1], at[2]), fo: stand(ex<Expr>(t, [0, "stern"], [T_BRIDGE, "proud"]), { gl: [-0.23, 0.8], gr: [0.23, 1.02], headTilt: 0.1 }) });
      card(out, "bridgeDec", 700, 900, bridgeDecree, near(Ba(at[0], at[1], at[2]), 0.93, 0.0, 0.34), 0.44, 0.566, { rot: 0.03 * Math.sin(t * 3) });
      flyers(Ba(0, 0, 0)[0] - 50, 40, -30, 3, 12);
      break;
    }
    case 20: {
      // over the bay: he points out across the water to Goat Island
      const dx = 0.588, dz = 0.809, c0 = cam.pos;
      void dx; void dz;
      const at = Ba(HILL_TOP[0] - 0.55, HILL_TOP[1], HILL_TOP[2] - 1.1);
      P({ i: 1, o: NORTON, key: "emp", at, fo: stand(ex<Expr>(t, [0, "proud"], [T_GOAT, "grin"]), { prop: "point", headTilt: -0.05 }) });
      flyers(c0.x + 30, c0.y + 17, c0.z + 40, 4, 10);
      break;
    }
    case 21: {
      // dusk rain on California Street: his last walk; he falls by the church and his plumed hat rolls on the cobbles
      const p0 = walk21(t), fallen = t > T_COLLAPSE - 0.05, fu = smooth((t - (T_COLLAPSE - 0.05)) / 0.35);
      if (!fallen) walker(1, NORTON, "emp", p0, 1, 0, "tired", 1.1, "stroll");
      else { put(cam, out, t, { i: 1, o: { ...NORTON, hat: null }, key: "empF", at: [p0[0], 0.5 * fu, p0[2]], fo: { mode: "fall", expr: "sleep", blink: 1 }, roll: -1.48 * fu, blob: false }); blob(out, p0[0] + 0.9, 0, p0[2], 1.4); }
      if (fallen) { const u = clamp01((t - T_COLLAPSE) / 0.9), hx = p0[0] + 0.5 + 1.25 * u, hy = lerp(1.9, 0.13, Math.min(1, u * 2.2)) + 0.25 * Math.sin(Math.min(1, u * 2.2) * Math.PI) * (1 - u);
        card(out, "hatN", 460, 390, hatCard({ ...NORTON, hatI: 1 }), [hx, hy + 0.12, p0[2] + 0.5 + 0.3 * u], 1.0, 0.97, { rot: -3.5 * u * (1 - 0.3 * u) }); }
      if (t > T_DIED - 0.4) walker(130, CIT(7), "c7", Ci(lerp(9.5, 6.4, smooth((t - T_DIED + 0.4) / 0.9)), 0, 0.6), -1, 0, "shock", 2.2, "stroll");
      break;
    }
    case 22: {
      // the funeral: the street packed on both sides, heads bowed, the black hearse and its plumed horses rolling north
      const c = hearse22(t);
      veh("hearse", "", c, 0, { s: 1.35 });
      for (const dx of [-0.95, 0.95]) { const at: V3 = [c[0] + dx, 0, c[2] + 5.6], ph = PH(t + 0.2 * dx, 1.1, 8); card(out, `hF${ph}`, 420, 900, horseFront(ph), [at[0], 1.95, at[2]], 1.82, 3.9); blob(out, at[0], 0, at[2] - 0.5, 1.8); }
      for (let m = 0; m < 12; m++) { const v = (m * 5) % 12, x = c[0] + (m % 4 - 1.5) * 1.55, z = c[2] - 3.9 - 1.6 * Math.floor(m / 4); P({ i: 260 + m, o: MOURN(v), key: `m${v}`, at: [x, 0, z], fo: { mode: "stroll", phase: walk22(m), expr: "sad" } }); }
      let k = 0;
      for (const sx of [-1, 1]) for (let r2 = 0; r2 < 3; r2++) for (let z = -34; z < 22; z += 1.05) {
        const x = sx * (6.55 + 0.75 * r2) + 0.18 * (hh(k, 71) - 0.5), zz = z + 0.4 * r2 + 0.3 * hh(k, 72), v = k % 12;
        P({ i: 200 + (k % 23), o: MOURN(v), key: `m${v}`, at: Ci(x, SW, zz), fo: { mode: "stand", expr: "sad", headTilt: 0.14, blink: 0, prop: v % 4 === 1 ? "cane" : undefined }, blob: false });
        k++;
      }
      for (let r2 = 0; r2 < 2; r2++) for (let x = -30; x < 30; x += 1.0) if (Math.abs(x) > 8.6) { const v = (((r2 * 5 + Math.round(x * 3)) % 12) + 12) % 12; P({ i: 230 + (((r2 * 60 + Math.round(x)) % 17) + 17) % 17, o: MOURN(v), key: `m${v}`, at: Ci(x + 0.2 * r2, SW, -6.6 - 0.75 * r2), fo: { mode: "stand", expr: "sad", headTilt: 0.14, blink: 0 }, blob: false }); }
      break;
    }
    case 23: {
      // the final image: his plumed hat hung on a fence post over the bay; beyond it the 1936 bridge runs through Goat Island
      card(out, "hatN", 460, 390, hatCard({ ...NORTON, hatI: 1 }), Ba(POST[0], POST[1] + 1.12 + 0.2, POST[2]), 0.72, 0.61, { rot: 0.03 * Math.sin(t * 2.6) });
      flyers(Ba(0, 0, 0)[0] + 40, 30, 60, 4, 14);
      break;
    }
  }
  void [T_NAME, T_PRICES, T_PARADE, T_INSPECT, T_REST, T_HOME, T_OFFICERS, T_ORDER2, T_FUNERAL, T_1936, T_IGNORED, fxBurst, fxStars, CARD_K, sparkle, FPS];
  return out;
};
const T_UNI = () => TT.T_UNIFORM;
const h3 = (a: V3, x: number, y: number, z: number): V3 => [a[0] + x, a[1] + y, a[2] + z];
const lerp3v = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
