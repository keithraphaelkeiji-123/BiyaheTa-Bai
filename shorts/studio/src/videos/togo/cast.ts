// "Togo" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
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
import { drawDog, DogOpts, DogPal, DogPose, TOGO, BALTO, TEAM, BRONZE, GHOST } from "./dogs";
const {
  T_ANOTHER, T_CHILD, T_MEDICINE, T_EXPIRED, T_SHUT, T_PLANES, T_RISKY, T_CURE, T_TWENTY, T_SNOW, T_SEPP, T_TOGO, T_TWELVE, T_PUPPY, T_AWAY,
  T_JUMPED, T_WINDOW, T_WIND, T_85, T_HOURS, T_BROKE, T_THIRTY, T_FLIP, T_THREW, T_SNOW2, T_DUG, T_BARE, T_530, T_REACHED,
  T_VIAL, T_STAT2, T_HERO, T_STAT3, T_2001, T_76, T_LATE,
  Ic, Sh, Tr, Nm, Pk, Rm, LEAD: DLEAD, ice1, ice17, relay10, land19, ridge21, balto23, sled24, DIG, nome27, pup16, breakAt,
  RAILX, NEIGH, HOME, ROADH, BLIZ, PLANE, ROCK, PED, SEW, add,
} = TT;
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067", "#a8744e", "#8a5a3a", "#6a4430"];
/** Seppala (our recurring musher): a blue parka with a fur ruff, blond moustache */
const SEPP: Outfit = { jacket: "#3f6f9e", pants: "#4a4038", boots: "#c8a878", hat: "parka", cap: "#3f6f9e", moustache: "#d8b070", hair: "#d8b070", belt: "#c8323a", skin: SK[0] };
const SEPPF: Outfit = { ...SEPP, frost: 1, moustache: "#fbfdff" };
const SEPPB: Outfit = { ...SEPP, back: true };
/** Kaasen: a big man in a brown fur parka, dark moustache */
const KAAS: Outfit = { jacket: "#8a5c38", pants: "#3e3a3a", boots: "#c8a878", hat: "parka", cap: "#8a5c38", moustache: "#4a3222", belt: "#3a5a48", build: "stout", skin: SK[1] };
const KAASF: Outfit = { ...KAAS, frost: 0.8, moustache: "#e8eef4" };
const MUSH = (v: number): Outfit => ({ jacket: ["#a84a34", "#4a7a5a", "#c8953a", "#6a5a8a"][v % 4], pants: ["#4a4038", "#3e4450"][v % 2], boots: "#c8a878", hat: "parka", cap: ["#a84a34", "#4a7a5a", "#c8953a", "#6a5a8a"][v % 4], moustache: v % 2 ? undefined : "#3a2a22", belt: "#e8d8b0", skin: SK[[1, 3, 0, 4][v % 4]] });
const TOWN = (v: number): Outfit => v % 3 === 1 ? { jacket: "#7a3a4a", pants: "#2a2a30", boots: "#3a2a22", hat: "ladyhat", dress: "#7a3a4a", cap: "#4a2a3a", hair: "#5a3a22", skin: SK[0] } : { jacket: ["#5a4636", "#3a4a5e", "#4a5a44"][v % 3], pants: "#2e2e36", boots: "#2a221e", hat: v % 2 ? "cap" : "fedora", cap: "#4a4a56", moustache: v % 4 === 0 ? "#4a3222" : undefined, skin: SK[v % 4] };
const DOC: Outfit = { jacket: "#f0f2f4", pants: "#4a4c58", boots: "#2a221e", hat: "hair", hair: "#b8b4b0", moustache: "#b8b4b0", buttons: "#9aa4b0", skin: SK[1] };
const NURSE: Outfit = { jacket: "#f2f4f6", pants: "#e8e8ec", boots: "#4a3a34", hat: "mob", hair: "#6a4428", dress: "#f2f4f6", skin: SK[2], look: { hc: "#ffffff", hb: "#e8574a", apron: "#ffffff", c: "#a8c4e0", skirt: "#a8c4e0" } } as Outfit;
const KID = (v: number): Outfit => ({ jacket: ["#f0e4c8", "#a8c4dc", "#e8b8a8", "#c8d8a8"][v % 4], pants: "#5a5a6a", boots: "#4a3a34", hat: v % 2 ? "long" : "hair", hair: ["#3a2418", "#c8903a", "#1e1612", "#8a4a2a"][v % 4], build: "kid", skin: SK[[2, 0, 4, 3][v % 4]] });
const WKID = (v: number): Outfit => ({ ...KID(v), jacket: ["#c83a3a", "#3a6ab0", "#e0a030", "#4a8a5a"][v % 4], hat: "cap", cap: ["#e0a030", "#c83a3a", "#3a6ab0", "#c83a3a"][v % 4] });
const LADY: Outfit = { jacket: "#b8584a", pants: "#4a3a3a", boots: "#4a3226", hat: "hair", hair: "#8a5a30", dress: "#b8584a", skin: SK[1] };
const PILOT: Outfit = { jacket: "#6a4a30", pants: "#4a4038", boots: "#2a221e", hat: "cap", cap: "#5a3a22", belt: "#2a221e", skin: SK[1] };
const MECH: Outfit = { jacket: "#5a6a7a", pants: "#4a5664", boots: "#2a221e", hat: "cap", cap: "#a83a2c", moustache: "#3a2a22", skin: SK[2] };
const COND: Outfit = { jacket: "#26304a", pants: "#222838", boots: "#1e1a1a", hat: "cap", cap: "#26304a", buttons: "#e8c040", moustache: "#8a8480", skin: SK[0], look: { capk: "kepi" } } as Outfit;
const MOD = (v: number): Outfit => ({ jacket: ["#e0563a", "#3a8ac0", "#6ab04a", "#8a5ab0"][v % 4], pants: ["#3a5a8a", "#4a4a5a"][v % 2], boots: "#f0f0f0", hat: v % 2 ? "long" : "hair", hair: ["#1e1612", "#6a3a1e", "#1e1612", "#c8903a"][v % 4], build: v < 4 ? "kid" : "adult", skin: SK[[4, 1, 6, 2][v % 4]] });

// ---- effect drawings ----
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = puffDraw;
const snowPuff = (k: number) => (p: Pen) => { const g = p.g; for (let i = 0; i < 8; i++) { const a = 2.4 + i * 0.83, d = 24 + 92 * k, r = (38 + 16 * (i % 3)) * (1 - 0.45 * k); g.fillStyle = `rgba(${i % 2 ? "240,246,254" : "210,222,240"},${(0.9 * (1 - k)).toFixed(3)})`; g.beginPath(); g.arc(150 + d * Math.cos(a), 160 + d * 0.7 * Math.sin(a), r, 0, 7); g.fill(); } };
/** a solid snow puff that breaks up and shrinks instead of fading (cards behind it stay covered) */
const snowBurst = (k: number) => (p: Pen) => { const g = p.g, s = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.6; for (const [dy, c] of [[7, "#bccbe4"], [-3, "#f0f5fd"]] as const) { if (k < 0.5) { g.fillStyle = c; g.beginPath(); g.arc(150, 156 + dy, 52 + 20 * k, 0, 7); g.fill(); } for (let i = 0; i < 8; i++) { const a = 2.4 + i * 0.83, d = 24 + 92 * k, r = (40 + 16 * (i % 3)) * (1 - 0.25 * k) * s; g.fillStyle = c; g.beginPath(); g.arc(150 + d * Math.cos(a), 156 + dy + d * 0.7 * Math.sin(a), Math.max(2, r - (dy < 0 ? 3 : 0)), 0, 7); g.fill(); } } };
const flake = (p: Pen) => p.ell(16, 16, 12, 12, "rgba(255,255,255,0.95)", 0);
const streak = (a: number) => (p: Pen) => { const g = p.g, gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.ellipse(128, 16, 126, 6, 0, 0, 7); g.fill(); };
/** blown ground snow: a long low veil */
const veilDraw = (seed: number) => (p: Pen) => { const g = p.g; for (let i = 0; i < 9; i++) { const x = 90 + i * 78, y = 100 + 34 * Math.sin(seed * 2 + i * 1.7), r = 80 + 26 * Math.sin(i * 2.1 + seed); const gr = g.createRadialGradient(x, y, 4, x, y, r); gr.addColorStop(0, "rgba(240,246,255,0.42)"); gr.addColorStop(1, "rgba(240,246,255,0)"); g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1.7, 0.7); g.translate(-x, -y); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); } };
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
/** the serum package: a crate wrapped in canvas and fur, roped, with a red cross tag (400 x 300) */
const pkgDraw = (p: Pen) => {
  p.poly([[40, 70], [360, 60], [372, 250], [30, 256]], "#c8a878", 12); p.poly([[44, 74], [356, 64], [360, 112], [40, 120]], "#e0c89c", 0);
  for (const [x, y] of [[80, 60], [140, 54], [210, 54], [280, 50], [330, 56]] as const) p.ell(x, y + 6, 40, 20, "#f0e4cc", 7);
  p.stroke([[34, 170], [368, 162]], 18, "#2a1e22"); p.stroke([[34, 170], [368, 162]], 9, "#e8d8b0"); for (const x of [120, 280]) { p.stroke([[x, 72], [x + 4, 250]], 18, "#2a1e22"); p.stroke([[x, 72], [x + 4, 250]], 9, "#e8d8b0"); }
  p.poly([[158, 124], [246, 122], [248, 212], [160, 214]], "#ffffff", 8); p.stroke([[203, 138], [204, 198]], 22, "#d2343a"); p.stroke([[174, 168], [234, 167]], 22, "#d2343a");
};
/** a hand holding up the old serum bottle (400 x 700) */
const bottleDraw = (ex2: number) => (p: Pen) => {
  p.poly([[158, 26], [242, 26], [246, 96], [154, 96]], "#3a3a42", 9); p.poly([[166, 92], [234, 92], [236, 140], [164, 140]], "#e6eef0", 8);
  p.poly([[164, 136], [236, 136], [306, 200], [310, 520], [90, 520], [94, 200]], "#e8c878", 11); p.poly([[104, 330], [296, 330], [300, 510], [100, 510]], "#c8923a", 0); p.stroke([[118, 216], [116, 480]], 12, "#fbf0d0");
  p.poly([[98, 236], [302, 236], [304, 452], [96, 452]], "#fbf6e8", 7);
  label(p, "DIPHTHERIA", 200, 276, 34, "#2a2430", "sans-serif", 184); label(p, "ANTITOXIN", 200, 316, 34, "#2a2430", "sans-serif", 184); p.stroke([[116, 344], [284, 344]], 4, "#9a9080");
  label(p, "EXPIRES 1924", 200, 384, 29, "#2a2430", "sans-serif", 184); if (ex2 > 0) { const g = p.g; g.save(); g.translate(200, 384); g.rotate(-0.09); g.scale(1.5 - 0.5 * ex2, 1.5 - 0.5 * ex2); g.strokeStyle = `rgba(210,30,40,${ex2})`; g.lineWidth = 9; g.beginPath(); g.ellipse(0, 0, 98, 32, 0, 0, 7); g.stroke(); g.restore(); }
  // the hand round the foot of it: sleeve, palm, fingers
  p.line([[230, 1040], [200, 600]], "#f0f2f4", 120); p.ell(200, 566, 92, 62, "#fffaf4", 11); for (let i = 0; i < 4; i++) p.ell(134 + i * 42, 508, 24, 34, "#fffaf4", 9); p.line([[300, 580], [318, 500]], "#fffaf4", 36);
};
/** Alaska, with the relay's red line growing west (1000 x 700) */
const mapDraw = (k: number) => (p: Pen) => {
  const g = p.g; p.poly([[6, 6], [994, 10], [990, 694], [8, 690]], "#a9c4d2", 8);
  g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 3; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(20, 420 + i * 30); g.quadraticCurveTo(150, 410 + i * 30, 300, 424 + i * 30); g.stroke(); }
  p.poly([[60, 300], [110, 262], [90, 210], [170, 150], [260, 96], [420, 50], [640, 28], [984, 26], [984, 680], [620, 684], [520, 640], [430, 676], [300, 640], [250, 560], [318, 520], [352, 470], [360, 420], [372, 380], [352, 340], [290, 336], [240, 350], [180, 346], [110, 336]], "#efe2bf", 7);
  g.save(); g.fillStyle = "#cbb98c"; for (const [x, y, s] of [[560, 130, 34], [620, 110, 40], [690, 134, 34], [760, 112, 38], [640, 560, 44], [710, 580, 50], [780, 556, 46], [850, 590, 40], [430, 230, 24], [250, 210, 22], [480, 560, 26]] as const) { g.beginPath(); g.moveTo(x - s, y + s * 0.6); g.lineTo(x, y - s); g.lineTo(x + s, y + s * 0.6); g.closePath(); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(x - s * 0.36, y - s * 0.42); g.lineTo(x, y - s); g.lineTo(x + s * 0.36, y - s * 0.42); g.closePath(); g.fill(); g.fillStyle = "#cbb98c"; } g.restore();
  p.stroke([[980, 330], [860, 350], [740, 330], [620, 372], [520, 392], [440, 440], [380, 560], [300, 620]], 9, "#86aec4");
  const R: [number, number][] = [[850, 372], [780, 352], [700, 346], [620, 382], [540, 396], [470, 420], [400, 452], [366, 438], [366, 396], [320, 356], [262, 340], [200, 336], [118, 318]];
  const L = R.length - 1, u = clamp01(k) * L, pts: [number, number][] = []; for (let i = 0; i <= Math.floor(u); i++) pts.push(R[i]); if (u < L) { const i = Math.floor(u), f = u - i; pts.push([lerp(R[i][0], R[i + 1][0], f), lerp(R[i][1], R[i + 1][1], f)]); }
  if (pts.length > 1) { p.stroke(pts, 20, "#fff6e0"); p.stroke(pts, 13, "#d2242e"); }
  const e = pts[pts.length - 1]; p.ell(e[0], e[1], 14, 14, "#d2242e", 6);
  p.ell(850, 372, 15, 15, "#ffffff", 7); p.ell(112, 316, 15, 15, "#ffffff", 7);
  label(p, "NENANA", 846, 424, 42, "#2a2430", "serif", 260); label(p, "NOME", 128, 384, 44, "#2a2430", "serif", 200); label(p, "BERING SEA", 130, 530, 30, "#4a7288", "serif", 210); label(p, "ALASKA", 620, 230, 64, "#b09a68", "serif", 320);
};
/** the opened crate: quilted lining and rows of glass vials, all whole (900 x 640) */
const vialsDraw = (n: number) => (p: Pen) => {
  p.poly([[20, 60], [880, 60], [860, 620], [40, 620]], "#9a7044", 13); p.poly([[70, 104], [830, 104], [812, 578], [88, 578]], "#e8d4c0", 9);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const x = 148 + i * 121, y = 142 + j * 226, lit = i + j * 6 < n;
    p.poly([[x - 40, y + 26], [x + 40, y + 26], [x + 42, y + 194], [x - 42, y + 194]], lit ? "#f4c84a" : "#c8a45a", 8); p.poly([[x - 39, y + 32], [x + 39, y + 32], [x + 39, y + 70], [x - 39, y + 70]], "#f4fafa", 0); p.stroke([[x - 24, y + 44], [x - 24, y + 178]], 9, "rgba(255,255,255,0.85)");
    p.poly([[x - 20, y - 14], [x + 20, y - 14], [x + 22, y + 28], [x - 22, y + 28]], "#8a5a34", 7); p.poly([[x - 28, y + 104], [x + 30, y + 104], [x + 30, y + 156], [x - 28, y + 156]], "#ffffff", 4); p.stroke([[x + 1, y + 114], [x + 1, y + 146]], 9, "#d2343a"); p.stroke([[x - 15, y + 130], [x + 17, y + 130]], 9, "#d2343a"); }
};
/** two bare hands clawing (r = 0..1 the stroke), red with cold (800 x 420) */
const handDraw = (p: Pen) => { const c = "#f2a890"; p.g.translate(0, 640); p.line([[150, -700], [150, 140]], "#8a5c38", 120); p.ell(150, 54, 78, 26, "#d8c3a0", 9); p.ell(150, 170, 74, 66, c, 11); for (let i = 0; i < 4; i++) p.line([[102 + i * 32, 214], [94 + i * 37, 276 - 6 * Math.abs(i - 1.5)]], c, 27); p.line([[214, 160], [250, 214]], c, 28); for (let i = 0; i < 4; i++) p.ell(94 + i * 37, 278 - 6 * Math.abs(i - 1.5), 8, 9, "#ffd8cc", 0); p.stroke([[110, 180], [186, 180]], 4, "#c87864"); };
/** Kaasen's arms digging: sleeves from the shoulders to bare red hands, one up, one down (800 x 700) */
const digArms = (w: number) => (p: Pen) => { for (const s2 of [-1, 1]) { const y = 470 - 95 * w * s2, x = 400 + s2 * (150 + 12 * w * s2), sx = 400 + s2 * 128; p.line([[sx, 268], [400 + s2 * 222, 372 - 40 * w * s2], [x + s2 * 14, y - 66]], "#8a5c38", 62); p.ell(x + s2 * 10, y - 52, 48, 22, "#e6d8bc", 8); p.ell(x, y, 42, 40, "#f2a890", 9); for (let i = 0; i < 4; i++) p.line([[x - 29 + i * 19, y + 22], [x - 33 + i * 22, y + 62]], "#f2a890", 17); } };
/** two sleeves and hands folded round the puppy (600 x 260) */
const armsDraw = (p: Pen) => { p.line([[60, 40], [120, 176], [300, 200]], "#b8584a", 58); p.line([[540, 40], [480, 176], [330, 206]], "#b8584a", 58); p.ell(322, 200, 34, 28, SK[1], 8); p.ell(276, 206, 34, 28, SK[1], 8); };
const moundDraw = (p: Pen) => { p.poly([[10, 290], [60, 190], [150, 130], [240, 150], [330, 96], [440, 134], [530, 200], [592, 292]], "#eaf1fa", 0); p.stroke([[10, 290], [60, 190], [150, 130], [240, 150], [330, 96], [440, 134], [530, 200], [592, 292]], 8, "#8aa0c4"); p.stroke([[120, 230], [220, 206], [300, 226]], 7, "#c4d2e8"); p.stroke([[360, 190], [450, 210]], 7, "#c4d2e8"); };
const crackDraw = (k: number) => (p: Pen) => { const P0: [number, number][] = [[10, 130], [110, 90], [190, 150], [300, 96], [400, 160], [520, 104], [640, 150], [760, 90], [890, 134]], n = Math.max(2, Math.ceil(k * P0.length)), q2 = P0.slice(0, n); p.stroke(q2, 26, "#eef6fc"); p.stroke(q2, 15, "#163c5c"); if (n > 4) p.stroke([P0[3], [350, 30], [430, 14]], 9, "#163c5c"); if (n > 6) p.stroke([P0[5], [590, 200], [680, 236]], 9, "#163c5c"); };
/** a tarpaulin sliding off the statue: s 0 = draped .. 1 = gone (700 x 700) */
const sheetDraw = (p: Pen) => { p.poly([[40, 660], [44, 300], [66, 130], [140, 84], [220, 150], [330, 160], [430, 60], [540, 90], [600, 240], [620, 660], [540, 630], [450, 668], [350, 632], [250, 668], [170, 634]], "#f2efe8", 12); for (const [a, c] of [[[230, 230], [200, 600]], [[350, 190], [360, 600]], [[470, 120], [500, 600]]] as [number, number][][]) p.stroke([a, c], 7, "#c4c0ba"); };
const paperDraw = (p: Pen) => { p.poly([[8, 10], [392, 6], [394, 510], [6, 514]], "#f6f0de", 9); label(p, "NOME SAVED", 200, 56, 50, "#241726", "serif", 350); p.stroke([[26, 92], [374, 92]], 5, "#241726"); label(p, "BALTO!", 200, 140, 74, "#241726", "serif", 350); p.poly([[40, 190], [360, 190], [360, 400], [40, 400]], "#c8c2b4", 6); const g = p.g; g.save(); g.translate(98, 180); g.scale(0.34, 0.225); drawDog({ pose: "stand" }, { ...BRONZE, fur: "#4a4650", dark: "#33303a", light: "#e8e4dc", metal: true })(p); g.restore(); for (let i = 0; i < 4; i++) p.stroke([[36, 426 + i * 22], [364 - 40 * (i % 2), 426 + i * 22]], 5, "#a49c8c"); };
const shard = (s: number) => (p: Pen) => p.poly(s % 2 ? [[10, 20], [84, 8], [60, 90]] : [[20, 10], [90, 50], [30, 88]], "#e4f4fc", 5);

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => { if (Math.hypot(cam.pos.x - g.at[0], cam.pos.z - g.at[2]) < 1.0) return; put(cam, out, t, g); };
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, fo, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else put(cam, out, t, { i, o, key, at, fo: { mode: "stroll", phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, ...fo }, blob: false });
    blob(out, x, y, z, 1);
  };
  /** one dog: a card like the people, sharper up close; faces (dx, dz) unless the pose is a front one */
  const dog = (i: number, key: string, at: V3, c: DogPal, o: DogOpts, sc = 1, mirror = false, withBlob = true) => {
    const [x, y, z] = at; if (Math.hypot(cam.pos.x - x, cam.pos.z - z) < 0.85) return;
    const d = cam.pos.distanceTo(tmp.set(x, y + 0.6 * sc, z)) / sc, [w, h2, k] = tier(d), side = o.pose === "run" || o.pose === "stand";
    const oo: DogOpts = { blink: c.metal ? 0 : lidAt(t, i), ...o };
    out.places.push({ key: `dog|${key}|${fkey(oo)}`, x, y, z, scale: sc, size: [w, h2, k], draw: drawDog(oo, c), mirror });
    if (withBlob) { blob(out, x, y, z, sc * (side || o.pose === "lie" ? 1.15 : 0.95)); if (side) blob(out, x + cam.right.x * 0.24 * sc, y, z + cam.right.z * 0.24 * sc, sc * 0.8); }
  };
  /** a harnessed dog running along (dx, dz): front, side or back drawing by where the lens is */
  const runner = (i: number, key: string, at: V3, c: DogPal, dx: number, dz: number, rate: number, o: Partial<DogOpts> = {}, sc = 1) => {
    const tx = cam.pos.x - at[0], tz = cam.pos.z - at[2], cc = (tx * dx + tz * dz) / (Math.hypot(tx, tz) || 1), ph = q((((t * rate + 0.31 * i) % 1) + 1) % 1, 12);
    const pose: DogPose = cc > 0.6 ? "runF" : cc < -0.72 ? "runB" : "run";
    dog(i, key, at, c, { pose, ph, tongue: true, panting: q(0.5 + 0.5 * Math.sin(t * 9 + i), 3), mood: "brave", ...o }, sc, pose === "run" && dx * cam.right.x + dz * cam.right.z < 0);
  };
  /** snow kicked up at a place */
  const puffAt = (key: string, at: V3, age: number, size: number) => { if (age > 0 && age < 1) { const k = q(age, 8); card(out, `sb${k}`, 300, 300, snowBurst(k), [at[0], at[1] + 0.1 + 0.3 * age, at[2]], size * (0.5 + 0.9 * age), size * (0.5 + 0.9 * age), {}); } void key; };
  /** a dog team and its musher; at = the sled's centre on the ground, running along (dx, dz) */
  const team = (at: V3, dx: number, dz: number, lead: DogPal, leadKey: string, musher: [number, Outfit, string] | null, o: { pairs?: number; rate?: number; expr?: Expr; frost?: number; spray?: number; sled?: string; mood?: DogOpts["mood"] } = {}) => {
    const rate = o.rate ?? 2.6, n = o.pairs ?? 3, A = (f: number, sd: number, y = 0): V3 => [at[0] + dx * f - dz * sd, at[1] + y, at[2] + dz * f + dx * sd], yaw = Math.atan2(dx, dz), fr = o.frost ?? 0;
    veh("sled", o.sled ?? "#b07a48", at, yaw); veh(n === 3 ? "gang" : "gang1", "", at, yaw);
    for (let r = 0; r < n; r++) for (const sd of [-0.42, 0.42]) { const i = 10 + r * 2 + (sd > 0 ? 1 : 0), v = (r * 2 + (sd > 0 ? 1 : 0)) % 4; runner(i, `t${v}`, A(2.25 + 1.4 * r + 0.12 * Math.sin(t * 2 + i), sd), TEAM[v], dx, dz, rate, { frost: fr, mood: o.mood ?? "calm" }); }
    runner(3, leadKey, A(n === 3 ? DLEAD : 3.9, 0), lead, dx, dz, rate, { frost: fr, grey: lead === TOGO ? 1 : 0 });
    if (musher) { const [i, ou, k] = musher, m = A(-1.72, 0, 0.04), v = viewOf(cam, m[0], m[2], dx, dz), bob = 0.025 * Math.abs(Math.sin(t * 8));
      if (v.side) out.places.push(person(cam, { i, o: ou, okey: k }, m[0], m[1] + bob, m[2], { side: true, mirror: v.mirror }, {}, { mode: "push", pose: 0.75, expr: o.expr ?? "stern", blink: lidAt(t, i) }));
      else put(cam, out, t, { i, o: ou, key: k, at: [m[0], m[1] + bob, m[2]], fo: stand(o.expr ?? "stern", { prop: "hold", headTilt: 0.04 * Math.sin(t * 5) }), blob: false }); }
    const sp = o.spray ?? 1; if (sp) for (let k = 0; k < 7; k++) { const age = (t * 2.2 + k / 7) % 1, w = k % 3; puffAt("s", A((w === 0 ? 1.9 : w === 1 ? 4.6 : -1.6) - 1.7 * age, (k % 2 ? 0.45 : -0.45) + 0.2 * Math.sin(k * 2)), age, 0.75 * sp); }
  };
  const flyers = (cx: number, cy: number, cz: number, n = 3, r = 9, c = "#3a3440", sc = 0.9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `b${c}${ph}`, 200, 120, bird(ph, c), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sc, sc * 0.6); } };
  const smoke = (key: string, at: V3, n: number, life: number, size: number, rise: number, dx: number, dz: number, c = "200,196,190", a0 = 0.8) => {
    for (let k = 0; k < n; k++) { const u = (((t / life + k / n) % 1) + 1) % 1, seed = (k % 5) + 1, a = q(a0 * (1 - u) * Math.min(1, u * 6), 10);
      card(out, `sm${key}${seed}${a}`, 400, 300, smokeDraw(seed, a, c), [at[0] + dx * u, at[1] + rise * u, at[2] + dz * u], size * (0.5 + u), size * 0.75 * (0.5 + u), { soft: true }); }
  };
  const breath = (at: V3, k = 0, sz = 0.3) => { const u = (((t * 0.7 + k) % 1) + 1) % 1, a = q(0.55 * (1 - u) * Math.min(1, u * 5), 8); card(out, `br${a}`, 400, 300, smokeDraw(2, a, "245,250,255"), [at[0] + cam.right.x * 0.22 * u, at[1] + 0.1 * u, at[2] + cam.right.z * 0.22 * u], sz * (0.4 + u), sz * 0.7 * (0.4 + u), { soft: true }); };
  /** quiet snowfall round the lens (fixed columns: each flake falls on its own line) */
  const FW = new THREE.Vector3(-cam.right.z, 0, cam.right.x).negate();
  const snowfall = (n: number) => { for (let k = 0; k < n; k++) { const d = 1.8 + 10 * hh(k, 41), sx = (hh(k, 42) - 0.5) * d * 1.1, y = 3.4 - (((hh(k, 43) * 6 + t * (0.6 + 0.5 * hh(k, 44))) % 6 + 6) % 6), sz = 0.03 + 0.03 * hh(k, 47); card(out, "flk", 32, 32, flake, [cam.pos.x + FW.x * d + cam.right.x * (sx + 0.25 * Math.sin(t * 1.1 + k)), cam.pos.y + y, cam.pos.z + FW.z * d + cam.right.z * (sx + 0.25 * Math.sin(t * 1.1 + k))], sz * (0.6 + 0.16 * d), sz * (0.6 + 0.16 * d), { soft: true }); } };
  /** the gale: fast streaks across the frame and long veils of ground snow */
  const gale = (k: number, dir = -1) => {
    for (let i = 0; i < 56 * k; i++) { const d = 1.7 + 11 * hh(i, 51), W2 = d * 1.6 + 2, sp = 11 + 8 * hh(i, 52), x = ((((hh(i, 53) * W2 + t * sp) % W2) + W2) % W2) - W2 / 2, y = (hh(i, 54) - 0.45) * d * 1.05, a = q(0.35 + 0.5 * hh(i, 55), 4);
      card(out, `st${a}`, 256, 32, streak(a), [cam.pos.x + FW.x * d + cam.right.x * x * dir, cam.pos.y + y - 0.12 * x, cam.pos.z + FW.z * d + cam.right.z * x * dir], 0.35 + 0.1 * d, 0.02 + 0.006 * d, { soft: true, rot: dir * 0.12 }); }
    for (let i = 0; i < 9 * k; i++) { const d = 7 + 2.2 * i, W2 = 16 + d, x = ((((hh(i, 57) * W2 + t * (7 + 4 * hh(i, 58))) % W2) + W2) % W2) - W2 / 2, e = Math.min(1, (W2 / 2 - Math.abs(x)) / 3); if (e < 0.05) continue; card(out, `vl${i % 4}`, 800, 200, veilDraw(i % 4), [cam.pos.x + FW.x * d + cam.right.x * x * dir, s.set === "trail" || s.set === "ice" || s.set === "shore" ? 0.45 : 0.5, cam.pos.z + FW.z * d + cam.right.z * x * dir], 7, 1.1 * e, { soft: true }); }
  };
  if (s.snow) snowfall(Math.round(70 * s.snow));
  if (s.gale) gale(s.gale);
  /** the bronze: always the same card, never blinking; flat = seen side-on */
  const bronze = (at: V3, o: Partial<DogOpts>, sc: number, mirror = false) => dog(0, "bz", at, BRONZE, { pose: "stand", blink: 0, ...o }, sc, mirror, false);

  switch (id) {
    case 1: case 2: {
      // the hook: Togo and his team at full stretch in a gale over cracking ice; Seppala rides the runners
      const p = ice1(t); team(p, 1, 0, TOGO, "togo", [1, SEPPF, "seppf"], { rate: 2.7, frost: 0.0, spray: 1.25, expr: ex<Expr>(t, [0, "stern"], [3.2, "angry"]) });
      for (const [t0, x, z, r] of [[0.75, 13.5, 1.7, 0.4], [1.2, 9.5, -2.6, -0.3], [2.4, 7.0, 1.9, 0.2]] as const) { const k = clamp01((t - t0) / 0.35); if (k > 0) card(out, `ck${q(k, 9)}`, 900, 260, crackDraw(q(k, 9)), Ic(x - 18 + (t0 > 2 ? 6 : 0), 0.05, z), 5.2, 1.5, { flat: true, rot: r }); }
      break;
    }
    case 3: {
      // the bronze in Central Park, children round it
      bronze(Pk(0.05, ROCK - 0.02, 0.05), {}, 1.25);
      P({ i: 20, o: WKID(0), key: "wk0", at: Pk(-0.98, 0.05, 1.75), fo: stand("laugh", { wave: 0.6 + 0.4 * Math.sin(t * 7) }) }); P({ i: 21, o: WKID(1), key: "wk1", at: Pk(1.2, 0.05, 1.6), fo: stand(ex<Expr>(t, [0, "smile"], [T_ANOTHER + 0.6, "grin"]), { prop: "point", headTilt: -0.12 }) });
     
      break;
    }
    case 4: {
      // Nome: people lean into the cold, a dog team waits, chimney smoke
      walker(30, MUSH(1), "m1", Nm(1.9, 0.05, 14 - 1.2 * (t - 5.9)), 0, -1, "tired", 1.5); walker(31, TOWN(1), "tw1", Nm(-2.6, 0.05, 10 + 1.0 * (t - 5.9)), 0, 1, "nervous", 1.5); walker(32, MUSH(2), "m2", Nm(-1.4, 0.05, 24 - 1.1 * (t - 5.9)), 0, -1, "stern", 1.5); walker(33, TOWN(2), "tw2", Nm(3.0, 0.05, 30), 0, -1, "sad", 1.4);
      dog(34, "t0", Nm(0.6, 0.05, 11.5 - 1.2 * (t - 5.9)), TEAM[0], { pose: "stand", mood: "calm" }, 1, false);
      for (const [x, z] of [[21, 10], [-24, 18], [34, 28], [-30, 40], [22, 44], [-20, 6]] as const) smoke(`ch${x}`, Nm(x, 5.4, z), 4, 4, 2.2, 5, 3, 0, "206,206,214", 0.65);
      break;
    }
    case 5: {
      // the ward: a sick child sits up coughing, the nurse bends to her with a cup; two more in the beds
      const cough = t > T_CHILD ? Math.max(0, Math.sin(t * 13)) * (Math.sin(t * 2.6) > -0.2 ? 1 : 0) : 0;
      P({ i: 40, o: KID(1), key: "k1", at: Rm(0, 0.05, 0.66 - 0.02 * cough, -2.75), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "tired"], [T_CHILD, "pained"], [9.6, "sad"]), tilt: 4 * cough, headTilt: 0.12 + 0.05 * cough } });
      P({ i: 41, o: KID(0), key: "k0", at: Rm(0, -2.5, 0.5, -2.8), blob: false, fo: { mode: "sit", expr: "sleep", blink: 1, headTilt: 0.26 } }); P({ i: 42, o: KID(2), key: "k2", at: Rm(0, 2.6, 0.5, -2.8), blob: false, fo: { mode: "sit", expr: "sad", headTilt: -0.2 } });
      P({ i: 43, o: NURSE, key: "nr", at: Rm(0, 1.2, 0, -1.8), fo: stand(ex<Expr>(t, [0, "sad"], [T_CHILD + 0.6, "nervous"]), { prop: "cup", tilt: -4, headTilt: -0.14 }) }); P({ i: 44, o: LADY, key: "ld", at: Rm(0, -0.68, 0, -2.0), fo: stand(ex<Expr>(t, [0, "sad"], [9.2, "teary"]), { prop: "hold", headTilt: 0.18 }) });
      card(out, "glw", 400, 400, glowDraw, Rm(0, -1.25, 2.3, -1.45), 2.0, 2.0, { soft: true });
      break;
    }
    case 6: {
      // the doctor holds up his only serum: expired
      const up = smooth((t - (T_MEDICINE - 0.35)) / 0.4), e2 = q(smooth((t - (T_EXPIRED - 0.05)) / 0.22), 6);
      P({ i: 45, o: DOC, key: "doc", at: Rm(1, -0.2, 0, -1.25), fo: stand(ex<Expr>(t, [0, "stern"], [T_EXPIRED, "sad"]), { headTilt: t > T_EXPIRED ? 0.1 : 0, prop: "hold" }) });
      card(out, `bt${e2}`, 400, 1000, bottleDraw(e2), Rm(1, 0.17, lerp(0.87, 1.19, up), 0.35), 0.3, 0.75);
      card(out, "glw", 400, 400, glowDraw, Rm(1, -0.75, 2.25, -1.15), 1.9, 1.9, { soft: true });
      break;
    }
    case 7: {
      // the harbour: a seal hunter looks out at the steamer frozen in; his dog sits by him
      P({ i: 46, o: { ...MUSH(0), back: true }, key: "m0b", at: Nm(-3.8, 0.02, -66.6), fo: stand("neutral", { prop: t > T_SHUT ? undefined : "salute", tilt: 1.5 * Math.sin(t * 2) }) }); dog(47, "t1b", Nm(-2.85, 0.02, -67.0), TEAM[1], { pose: "sitB" });
      smoke("ship", Nm(2.2, 12.6, -93), 3, 5, 2.6, 4, 5, 0, "150,150,160", 0.5); flyers(Nm(6, 0, 0)[0], 13, Nm(0, 0, -88)[2], 4, 10, "#f4f6fa", 1.1);
      break;
    }
    case 8: {
      // the biplane: its frozen pilot shivers in the open cockpit, the mechanic shakes his head
      const sh = 0.02 * Math.sin(t * 60), M = -0.62, L = (x: number, y: number, z: number): V3 => Nm(PLANE[0] + x * Math.cos(M) + z * Math.sin(M), y, PLANE[2] - x * Math.sin(M) + z * Math.cos(M));
      P({ i: 48, o: { ...PILOT, frost: 0 }, key: "pl", at: L(sh, 1.42, 0.02), blob: false, scale: 0.92, fo: { mode: "sit", expr: ex<Expr>(t, [0, "nervous"], [T_RISKY, "pained"]), headTilt: 0.05 * Math.sin(t * 40) } });
      P({ i: 49, o: MECH, key: "mc", at: L(0.6, 0, 2.95), fo: stand(ex<Expr>(t, [0, "stern"], [T_RISKY, "sad"]), { prop: "wrench", headTilt: 0.16 * Math.sin(t * 7) * (t > T_PLANES + 0.4 ? 1 : 0.2) }) });
      breath(L(0.25, 2.2, 0.3), 0.2, 0.35); breath(L(0.88, 1.3, 3.05), 0.6, 0.3);
      break;
    }
    case 9: {
      // the railhead at night: the conductor hands down the package; the first musher takes it to his heart
      const k = smooth((t - (T_CURE - 0.15)) / 0.5); veh("loco", "", Tr(RAILX + 9.7, 0.12, -4.5), 0); veh("carriage", "#5a3a2a", Tr(RAILX - 0.8, 0.12, -4.5), 0);
      smoke("lc", Tr(RAILX + 13, 4.6, -4.5), 5, 2.6, 2.4, 4, -2.5, 0, "214,220,236", 0.75); smoke("ls", Tr(RAILX + 1.6, 0.4, -3.0), 3, 1.6, 1.2, 0.8, 1.4, 1.0, "220,226,240", 0.6);
      P({ i: 50, o: COND, key: "cd", at: Tr(RAILX - 0.72, 0, -1.1), fo: stand(ex<Expr>(t, [0, "stern"], [T_CURE + 0.4, "relief"]), k < 0.5 ? { gl: [-0.14 + 1.22 * k, lerp(1.0, 0.84, k)], gr: [0.38 + 1.22 * k, lerp(1.0, 0.84, k)] } : { prop: "salute" }) });
      P({ i: 51, o: MUSH(0), key: "m0", at: Tr(RAILX + 0.62, 0, -0.75), fo: stand(ex<Expr>(t, [0, "neutral"], [T_CURE, "stern"], [T_CURE + 0.6, "proud"]), { ...(k >= 0.5 ? { gl: [-1.5 + 1.22 * k, 0.84] as [number, number], gr: [-0.94 + 1.22 * k, 0.84] as [number, number] } : { gl: [-0.45, 1.05] as [number, number], gr: [-0.1, 1.0] as [number, number], over: false }), headTilt: -0.05 }) });
      card(out, "pkg", 400, 300, pkgDraw, Tr(RAILX + lerp(-0.6, 0.62, k), lerp(1.05, 0.86, k) + 0.18 * Math.sin(Math.PI * k), lerp(-0.82, -0.42, k)), 0.62, 0.465);
      breath(Tr(RAILX - 0.45, 1.36, -0.9), 0.1); breath(Tr(RAILX + 0.95, 1.42, -0.55), 0.5);
      break;
    }
    case 10: { const p = relay10(t); team(p, 1, 0, TEAM[3], "t3l", [52, MUSH(2), "m2"], { rate: 2.8, spray: 1.2, expr: "angry" }); break; }
    case 11: {
      // the map on the doctor's desk: the red line runs 674 miles to Nome; a pencil hand follows it
      const k = q(smooth((t - 20.2) / 1.35), 60); card(out, `map${k}`, 1000, 700, mapDraw(k), Rm(1, 0, 0.83, -0.15), 1.25, 0.875, { flat: true });
      void T_SNOW; break;
    }
    case 12: {
      // the yard: Seppala kneels by Togo, a harness over his shoulder; the others in their kennels bark behind
      P({ i: 1, o: SEPP, key: "sepp", at: Tr(HOME + 0.42, 0, -5.55), fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile"], [T_SEPP, "grin"], [T_TOGO, "proud"]), headTilt: t > T_TOGO ? 0.14 : 0.04 * Math.sin(t * 2), prop: t < T_SEPP + 0.5 ? "salute" : undefined } });
      dog(3, "togo", Tr(HOME - 0.42, 0, -5.2), TOGO, { pose: "sit", grey: 1, mood: ex<string>(t, [0, "calm"], [T_TOGO, "happy"]) as DogOpts["mood"], tongue: t > T_TOGO, panting: q(0.5 + 0.5 * Math.sin(t * 9), 3), tilt: q(0.08 * Math.sin(t * 1.8), 20), look: t < T_TOGO ? 0.7 : 0 });
      for (let i = 0; i < 3; i++) dog(60 + i, `t${i}`, Tr(HOME + 5.2 + i * 2.3, 0, -7.1), TEAM[i], { pose: i === 1 ? "sit" : "stand", tongue: i !== 1, mood: "calm" }, 0.95, true);
      dog(63, "t3", Tr(HOME - 4.6, 0, -7.4), TEAM[3], { pose: "sit", mood: "calm" }, 0.95); smoke("hc", Tr(HOME + 3.6, 5.9, -13.5), 4, 4, 1.6, 4, 2, 0, "210,212,222", 0.6);
      break;
    }
    case 13: {
      // Togo's face: grey on the muzzle, a head tilt, a steady look
      dog(3, "togo", Tr(HOME - 0.62, 0, -5.1), TOGO, { pose: "sit", grey: 1, mood: ex<string>(t, [0, "calm"], [T_TWELVE, "brave"]) as DogOpts["mood"], tilt: q(lerp(0.0, -0.13, smooth((t - (T_TWELVE - 0.2)) / 0.35)), 40), look: q(lerp(0.6, 0, smooth((t - 26.0) / 0.4)), 10) });
      breath(Tr(HOME - 0.42, 0.72, -4.7), 0.0, 0.2);
      break;
    }
    case 14: {
      // the puppy, a red ribbon on, handed to the neighbour; he is not pleased
      const w = Math.sin(t * 11);
      P({ i: 64, o: LADY, key: "ld", at: Tr(NEIGH + 0.05, 0, -7.0), fo: stand(ex<Expr>(t, [0, "smile"], [T_AWAY, "grin"], [30.0, "nervous"]), { noArms: true, headTilt: 0.08 }) });
      dog(4, "pup", Tr(NEIGH + 0.05, 0.86, -6.72), TOGO, { pose: "sit", headK: 1.35, mood: t < T_AWAY ? "calm" : "sad", tilt: q(0.1 * w * (t > T_AWAY + 0.4 ? 1 : 0.2), 20), look: q(Math.sin(t * 2.4), 6) }, 0.42, false, false);
      card(out, "arms", 600, 260, armsDraw, Tr(NEIGH + 0.05, 0.98, -6.66), 0.78, 0.338);
      P({ i: 65, o: KID(0), key: "k0w", at: Tr(NEIGH - 0.6, 0, -6.2), fo: stand("laugh", { wave: 0.5 + 0.5 * w }) }); P({ i: 1, o: SEPP, key: "sepp", at: Tr(NEIGH + 0.92, 0, -8.0), fo: stand(ex<Expr>(t, [0, "smile"], [T_PUPPY + 0.3, "smile_closed"], [T_AWAY + 0.3, "nervous"]), { wave: 0.6 + 0.4 * Math.sin(t * 6) }) });
      break;
    }
    case 15: {
      // through the window, over the lens
      const t0 = T_WINDOW - 0.6, k = (t - (t0 - 0.12)) / 0.95, X = NEIGH - 3.35;
      if (t > T_JUMPED - 0.2 && k < 1.02) { const u = clamp01(k); dog(4, "pupr", Tr(X - 0.72 * u, Math.max(0, 1.0 + 1.5 * u - 2.45 * u * u - 0.05), lerp(-10.7, -6.2, u)), TOGO, { pose: "runF", ph: q(0.08 + 0.35 * u, 12), headK: 1.35, mood: "brave", tongue: true }, 0.52, false, false); }
      for (let i = 0; i < 16; i++) { const u = t - t0; if (u < 0 || u > 0.95) continue; const a = i * 2.4, v = 1.0 + 1.6 * hh(i, 61), y = 1.5 + (hh(i, 62) - 0.2) * 1.7 * u - 4.4 * u * u; if (y < 0.03) continue; card(out, `sd${i % 2}`, 100, 100, shard(i), Tr(X + Math.cos(a) * v * u * 0.8, y, -9.8 + (1.2 + 2.6 * hh(i, 63)) * u), 0.14 + 0.1 * hh(i, 64), 0.14 + 0.1 * hh(i, 64), { rot: a + u * 9 }); }
      if (t > t0) { puffAt("g", Tr(X, 1.3, -9.7), (t - t0) / 0.5, 1.1); puffAt("l", Tr(X - 0.7, 0, -6.2), (t - (t0 + 0.8)) / 0.5, 1.0); }
      P({ i: 64, o: LADY, key: "ld", at: Tr(NEIGH - 1.95, 0, -9.0), fo: stand(ex<Expr>(t, [0, "neutral"], [t0, "shock"]), { wave: t > t0 ? 1 : undefined, tilt: t > t0 ? 5 : 0 }) });
      break;
    }
    case 16: {
      // home: he bounds across the snow to Seppala, who throws his arms wide
      const p = pup16(t), near = p[0] > Tr(HOME - 0.85, 0, 0)[0];
      if (near) dog(4, "pup", add(p, 0, 0.16, 0.1), TOGO, { pose: "sit", headK: 1.35, mood: "happy", tongue: true, tilt: q(0.12 * Math.sin(t * 14), 20) }, 0.5, false, true); else { runner(4, "pup", p, TOGO, 1, 0, 3.4, { headK: 1.3, mood: "happy" }, 0.55); for (let k = 0; k < 4; k++) { const age = (t * 3 + k / 4) % 1; puffAt("p", add(p, -0.3 - 0.9 * age, 0, 0.1), age, 0.45); } }
      P({ i: 1, o: SEPP, key: "sepp", at: Tr(HOME + 0.1, 0, -5.8), fo: { mode: "sit", expr: "laugh", prop: "hug", headTilt: -0.1 } });
      dog(60, "t0", Tr(HOME - 5.4, 0, -8.6), TEAM[0], { pose: "sit", mood: "happy" }, 0.95);
      break;
    }
    case 17: { const p = ice17(t); team(p, 1, 0, TOGO, "togo", [1, SEPPF, "seppf"], { rate: 2.5, frost: 1, spray: 1.1, expr: "stern" }); break; }
    case 18: {
      // his face, white with frost, behind the handlebar; the sled and wheel dogs ahead
      const p = ice17(t); veh("sled", "", p, Math.PI / 2);
      P({ i: 1, o: SEPPF, key: "seppf", at: add(p, -1.72, 0.04 + 0.02 * Math.abs(Math.sin(t * 8)), 0), blob: false, fo: stand(ex<Expr>(t, [0, "stern"], [T_WIND, "pained"], [T_85, "angry"]), { gl: [-0.13, 1.03], gr: [0.2, 1.07], headTilt: 0.05 * Math.sin(t * 5), tilt: 2 * Math.sin(t * 3) }) });
      breath(add(p, -1.45, 1.28, 0.4), 0.2, 0.26);
      break;
    }
    case 19: { const p = land19(t); team(p, 0, -1, TOGO, "togo", [1, SEPPF, "seppf"], { rate: 2.4, frost: 1, spray: 1.1, expr: ex<Expr>(t, [0, "stern"], [T_HOURS, "relief"]) }); break; }
    case 20: {
      // hours later: from the beach they watch the sea ice tear apart
      const u = t - T_BROKE; P({ i: 1, o: SEPPB, key: "seppb", at: Sh(0.95, 0.03, -4.2), fo: stand("neutral", { tilt: u > 0 ? -3 : 0, wave: undefined }) }); dog(3, "togob", Sh(-0.15, 0.03, -4.0), TOGO, { pose: "sitB", tilt: u > 0 ? 0.1 : 0 });
      for (let i = 0; i < 16; i++) { const x = -13 + 26 * hh(i, 71), z = 1.5 + 22 * hh(i, 72), d = Math.hypot(x - 2.5, (z - 9) * 0.8), age = (t - breakAt(d) - 0.35 * hh(i, 73)) / 1.1; if (age > 0 && age < 1) { const k = q(age, 8), S2 = 2.6 + 2.6 * hh(i, 74); card(out, `sb${k}`, 300, 300, snowBurst(k), Sh(x, 0.2 + S2 * (0.9 * age - 0.7 * age * age), z), S2 * (0.6 + 0.5 * age), S2 * (0.8 + 0.6 * age), {}); } }
      flyers(0, 9, 3030, 5, 14, "#3a3440", 1.3);
      break;
    }
    case 21: { const p = ridge21(t); team(p, 1, 0, TOGO, "togo", [1, SEPP, "sepp"], { rate: 2.5, spray: 1.0, expr: "stern" }); flyers(p[0] + 8, 34, 150, 5, 16, "#4a3440", 2); break; }
    case 22: {
      // the roadhouse: a relay musher, done after his thirty miles, thaws over a mug; his dogs are already asleep
      P({ i: 70, o: MUSH(1), key: "m1", at: Tr(ROADH - 0.1, 0.36, -7.6), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "tired"], [T_THIRTY - 0.3, "smile_closed"]), prop: "cup", headTilt: 0.08 + 0.04 * Math.sin(t * 1.5) } });
      smoke("mug", Tr(ROADH + 0.3, 1.15, -7.3), 3, 1.6, 0.28, 0.4, 0.05, 0, "250,250,255", 0.6);
      dog(71, "t2l", Tr(ROADH - 0.3, 0, -6.1), TEAM[2], { pose: "lie", mood: "tired" }); dog(72, "t0l", Tr(ROADH + 0.62, 0, -5.6), TEAM[0], { pose: "lie", mood: "tired" }, 0.9, true);
      smoke("rc", Tr(ROADH + 4.4, 6.1, -14), 4, 4, 1.6, 4, 2, 0, "214,206,206", 0.6);
      break;
    }
    case 23: { const p = balto23(t); team(p, 1, 0, BALTO, "balto", [2, KAASF, "kaasf"], { rate: 2.6, frost: 0.0, spray: 1.1, expr: "stern" }); const L = add(p, 2.0, 1.0, 0.9); card(out, "glw", 400, 400, glowDraw, L, 1.9, 1.9, { soft: true }); break; }
    case 24: {
      // the gust: the sled rolls, the musher is thrown, the package flies out and drops in the drift
      const p = sled24(t), u = t - T_FLIP, k = smooth(u / 0.45), roll = 1.5 * k + 0.12 * Math.exp(-Math.max(0, u - 0.45) * 6) * Math.sin(Math.max(0, u - 0.45) * 22);
      veh("sled", "", [p[0], 0.3 * k, p[2]], Math.PI / 2, { roll: -roll });
      if (u < 0) { const bob = 0.02; out.places.push(person(cam, { i: 2, o: KAASF, okey: "kaasf" }, p[0] - 1.72, 0.04 + bob, p[2], { side: true, mirror: false }, {}, { mode: "push", pose: 0.8 + 0.2 * Math.sin(t * 9), expr: "pained" })); }
      else { const v = clamp01(u / 0.65); P({ i: 2, o: KAASF, key: "kaasf", at: [p[0] - 1.7 + 0.35 * v, Math.max(0, 1.0 * Math.sin(Math.PI * v)), p[2] + 1.0 * v], roll: q(0.9 * Math.sin(Math.PI * v * 0.9), 40), blob: v >= 1, fo: v < 1 ? { mode: "fall", expr: "shock" } : { mode: "sit", expr: ex<Expr>(t, [0, "shock"], [T_THREW + 0.3, "nervous"]), headTilt: 0.1 } }); puffAt("k", [p[0] - 1.35, 0, p[2] + 1.0], (u - 0.6) / 0.6, 1.6); }
      for (let r = 0; r < 1; r++) for (const sd of [-0.42, 0.42]) { const i = 10 + r * 2 + (sd > 0 ? 1 : 0); if (u < 0.1) runner(i, `t${i % 4}`, [p[0] + 2.25 + 1.4 * r, 0, p[2] + sd], TEAM[i % 4], 1, 0, 2.4, { mood: "calm" }); else dog(i, `t${i % 4}`, [p[0] + 2.25 + 1.4 * r, 0, p[2] + sd], TEAM[i % 4], { pose: "stand", mood: "sad", tilt: 0.1 }, 1, (i + r) % 2 === 0); }
      if (u > 0) { const w = clamp01((t - (T_FLIP + 0.12)) / 1.0), q0: V3 = [p[0], 0.75, p[2]], q1 = add(DIG, 0, 0.1, 0.4); if (w < 1) card(out, "pkg", 400, 300, pkgDraw, [lerp(q0[0], q1[0], w), lerp(q0[1], q1[1], w) + 2.5 * w * (1 - w) * 1.6, lerp(q0[2], q1[2], w)], 0.62, 0.465, { rot: q(w * 7, 30) }); puffAt("d", q1, (t - (T_FLIP + 1.1)) / 0.7, 1.7); for (let j = 0; j < 4; j++) puffAt("r", [p[0] - 1 + j * 0.8, 0, p[2] + 0.5], (u - 0.25 - 0.05 * j) / 0.7, 1.5); }
      if (t > T_FLIP + 1.1) card(out, "mound", 600, 300, moundDraw, add(DIG, 0, 0.17, 0.42), 1.15, 0.5);
      break;
    }
    case 25: {
      // he digs on his knees, snow flying; the sled on its side behind, Balto looks on
      const w = Math.sin(t * 13);
      P({ i: 2, o: KAASF, key: "kaasf", at: add(DIG, 0, 0.0, 0), fo: { mode: "sit", expr: ex<Expr>(t, [0, "nervous"], [T_SNOW2 + 0.3, "angry"]), tilt: 5 * w, headTilt: 0.05 * w, noArms: true } });
      card(out, "mound", 600, 300, moundDraw, add(DIG, 0, 0.17, 0.42), 1.3, 0.56);
      card(out, `dg${q(w, 5)}`, 800, 700, digArms(q(w, 5)), add(DIG, 0, 0.56, 0.46), 1.2, 1.05);
      for (let k = 0; k < 7; k++) { const age = (t * 2.3 + k / 7) % 1, a = k % 2 ? 1 : -1; puffAt("d", add(DIG, a * (0.25 + 0.9 * age), 0.35 + 0.9 * age - 1.1 * age * age, 0.5), age, 0.6); }
      veh("sled", "", Tr(BLIZ + 15.0, 0.3, -0.9), Math.PI / 2, { roll: -1.5 }); dog(3, "balto", add(DIG, -0.8, 0, -1.5), BALTO, { pose: "sit", mood: "brave", look: 0.9, tilt: 0.06 });
      break;
    }
    case 26: {
      // macro: bare red hands rake the snow away until the red cross shows, then lift
      const up = smooth((t - T_BARE) / 0.5), w = Math.sin(t * 12) * (1 - up), sh = clamp01((t - 55.0) / 1.1);
      card(out, "pkg", 400, 300, pkgDraw, add(DIG, 0, lerp(-0.1, 0.16, sh) + 0.24 * up, 0.62), 0.6, 0.45, { rot: 0.05 - 0.05 * up });
      for (const [x, z, k] of [[-0.42, 0.85, 1], [0.44, 0.88, 1], [0, 0.98, 1.05]] as const) card(out, "mound", 600, 300, moundDraw, add(DIG, x * (1 + 0.25 * sh), 0.05 - 0.05 * sh, z), 0.95 * k, 0.4);
      for (const s2 of [-1, 1]) { const rt = s2 * lerp(0.1, 0.3, up); card(out, "hnd", 300, 960, handDraw, add(DIG, s2 * lerp(0.2 + 0.05 * w * s2, 0.2, up) - 0.32 * Math.sin(rt), lerp(0.4 + 0.07 * w * s2, 0.5, up) + 0.32 * Math.cos(rt), lerp(0.92, 0.72, up)), 0.3 * s2, 0.96, { rot: rt }); }
      for (let k = 0; k < 5; k++) { const age = (t * 2.2 + k / 5) % 1; if (up < 0.4) puffAt("d", add(DIG, (k % 2 ? 1 : -1) * (0.2 + 0.5 * age), 0.15 + 0.35 * age, 0.95), age, 0.34); }
      break;
    }
    case 27: {
      // five-thirty in the morning: Balto staggers in down Front Street; people run out with lanterns
      const p = nome27(t), dn = clamp01((t - 58.6) / 1.2); team([p[0], 0.08, p[2]], 0, -1, BALTO, "balto", [2, KAASF, "kaasf"], { pairs: 1, rate: lerp(2.0, 0.9, dn), spray: 0.7 * (1 - dn), expr: ex<Expr>(t, [0, "tired"], [T_REACHED, "relief"]), mood: "tired" });
      const cheer = t > T_REACHED - 0.1; for (const [i, x, z, v] of [[80, -1.12, 10.7, 1], [81, 1.12, 10.3, 2], [82, 1.8, 15.2, 4], [83, -1.8, 15.6, 0]] as const) { P({ i, o: TOWN(v), key: `tw${v}`, at: Nm(x, 0.03, z), fo: stand(cheer ? "laugh" : i % 2 ? "shock" : "nervous", cheer ? { wave: 0.6 + 0.4 * Math.sin(t * 9 + i) } : { prop: "hold" }) }); }
      for (const [x, z] of [[-1.42, 10.55], [1.44, 10.15]] as const) { card(out, "lant", 120, 180, (pp) => { pp.arc(60, 40, 26, 26, 180, 360, 8); pp.poly([[30, 50], [90, 50], [96, 150], [24, 150]], "#ffd87a", 9); pp.poly([[22, 146], [98, 146], [98, 168], [22, 168]], "#3a3a42", 6); pp.ell(60, 104, 14, 24, "#fff6d0", 0); }, Nm(x, 0.72, z - 0.2), 0.22, 0.33); card(out, "glw", 400, 400, glowDraw, Nm(x, 0.78, z - 0.25), 1.42, 1.42, { soft: true }); }
      card(out, "glw", 400, 400, glowDraw, Nm(4.6, 3.6, 17.6), 2.6, 2.6, { soft: true }); breath(Nm(0, 0.8, p[2] - 4.2), 0.1, 0.4);
      break;
    }
    case 28: {
      // the crate is opened: every vial whole; the doctor's face lights up
      const n = Math.min(12, Math.max(0, Math.floor((t - 59.95) / 0.07)));
      card(out, `vi${n}`, 900, 640, vialsDraw(n), Rm(1, 0, 1.085, -0.2), 0.78, 0.555, { rot: 0 }); P({ i: 45, o: DOC, key: "doc", at: Rm(1, 0.0, 0.04, -1.35), fo: stand(ex<Expr>(t, [0, "nervous"], [T_VIAL, "relief"], [T_VIAL + 0.4, "laugh"]), { prop: "hold", headTilt: 0.06 }) });
      break;
    }
    case 29: {
      // the unveiling: the sheet flies off the bronze; Balto and Kaasen stand by; hats go up
      const u = t - (T_STAT2 - 0.35), k = clamp01(u / 0.75); bronze(Pk(0.05, ROCK - 0.02, 0.05), {}, 1.25);
      if (k < 1) card(out, "sheet", 700, 700, sheetDraw, Pk(-0.03 + 2.9 * k * k, ROCK + 0.62 + 1.0 * Math.sin(k * 2.2) - 1.2 * k * k, 0.4), 2.0 * (1 - 0.25 * k), 1.6 * (1 - 0.35 * k), { rot: -1.1 * k });
      const ch = u > 0.15; P({ i: 2, o: { ...KAAS, hat: "fedora", cap: "#5a3a22" }, key: "kaast", at: Pk(-1.28, 0.05, 1.9), fo: stand(ex<Expr>(t, [0, "smile"], [T_STAT2, "proud"]), { prop: ch ? "salute" : "hold" }) }); dog(3, "balto", Pk(-0.72, 0.05, 2.1), BALTO, { pose: "sit", tongue: true, mood: ch ? "happy" : "calm", look: ch ? 0 : 0.6 });
      for (const [i, x, z, v] of [[84, 1.3, 1.8, 4]] as const) P({ i, o: TOWN(v), key: `tw${v}`, at: Pk(x, 0.05, z), fo: stand(ch ? (i % 2 ? "laugh" : "grin") : "neutral", ch ? { wave: 0.6 + 0.4 * Math.sin(t * 9 + i) } : { prop: "hold", headTilt: 0.05 }) }); P({ i: 87, o: WKID(2), key: "wk2", at: Pk(0.72, 0.05, 2.4), fo: ch ? ({ mode: "dance", phase: q((t * 2.2) % 1, 12), expr: "laugh", wave: 1 } as FrontOpts) : stand("smile", { prop: "point" }) });
      if (ch) for (let i = 0; i < 26; i++) { const a = (t * 0.35 + hh(i, 81)) % 1; card(out, `cf${i % 4}`, 40, 40, (pp) => pp.poly([[4, 8], [36, 4], [32, 34], [8, 30]], ["#e0a030", "#d2343a", "#3a7ac0", "#ffffff"][i % 4], 0), Pk(-3 + 6 * hh(i, 82) + 0.2 * Math.sin(t * 4 + i), 4.6 - 4.4 * a, -0.4 + 3 * hh(i, 83)), 0.07, 0.07, { rot: t * 5 + i }); }
      break;
    }
    case 30: {
      // the hero: low angle; a newsboy waves the front page, a girl reaches up to the bronze
      bronze(Pk(0.05, ROCK - 0.02, 0.05), {}, 1.25);
      P({ i: 88, o: { ...WKID(3), hat: "cap", cap: "#6a5a4a", jacket: "#7a5a3a" }, key: "nb", at: Pk(0.78, 0.05, 1.75), fo: stand(ex<Expr>(t, [0, "grin"], [T_HERO, "laugh"]), { gr: [0.36, 1.26 + 0.03 * Math.sin(t * 8)], headTilt: -0.06 }) }); card(out, "news", 400, 520, paperDraw, Pk(1.17, 1.5 + 0.03 * Math.sin(t * 8), 1.85), 0.42, 0.55, { rot: 0.08 * Math.sin(t * 6) });
      break;
    }
    case 31: {
      // 2001: a small park, a small bronze; children who had not heard of him yet
      const run = t < 69.3; bronze(Pk(SEW + 0.0, PED - 0.02, 0.05), {}, 1.0);
      const rx = lerp(2.9, 1.08, clamp01((t - 67.7) / 1.5)); if (run) walker(90, MOD(0), "mo0", Pk(SEW + rx, 0.05, 1.15), -1, 0, "grin", 2.4); else P({ i: 90, o: MOD(0), key: "mo0", at: Pk(SEW + 1.08, 0.05, 1.15), fo: stand(ex<Expr>(t, [0, "grin"], [T_2001 - 0.2, "laugh"]), { prop: "point", headTilt: -0.1 }) });
      P({ i: 91, o: MOD(1), key: "mo1", at: Pk(SEW - 0.98, 0.05, 1.2), fo: stand(ex<Expr>(t, [0, "smile"], [T_STAT3, "grin"]), { wave: 0.5 + 0.5 * Math.sin(t * 6) }) });
      for (let i = 0; i < 12; i++) { const a = (t * 0.22 + hh(i, 91)) % 1; card(out, `lf${i % 3}`, 40, 40, (pp) => pp.ell(20, 20, 16, 9, ["#d8742c", "#c8502a", "#e0a03a"][i % 3], 3), Pk(SEW - 4 + 8 * hh(i, 92) + 0.5 * Math.sin(t * 2 + i), 4.5 - 4.4 * a, -1.5 + 4 * hh(i, 93)), 0.1, 0.1, { rot: t * 2 + i }); }
      break;
    }
    case 32: {
      // the final image: the girl's hand on the bronze; behind him, in the low sun, his team runs across the sky
      bronze(Pk(SEW + 0.0, PED - 0.02, 0.05), {}, 1.0);
      P({ i: 91, o: MOD(1), key: "mo1", at: Pk(SEW - 0.6, 0.05, 0.85), fo: stand(ex<Expr>(t, [0, "smile"], [T_76, "soft"]), { wave: 0.35, headTilt: 0.12 }) });
      const u = clamp01((t - 71.0) / 1.0), a0 = smooth(u); if (a0 > 0) { const lead = lerp(-4.2, 1.15, 1 - (1 - clamp01((t - 71.0) / 3.4)) ** 1.7), al = q(0.72 * a0, 12);
        for (let i = 0; i < 7; i++) { const row = Math.ceil(i / 2), x = lead - row * 1.42 - (i && i % 2 === 0 ? 0.2 : 0), y = 4.2 + 0.62 * (i && i % 2 === 0 ? 1 : 0) + 0.1 * Math.sin(t * 3 + i) - 0.07 * row, ph = q((((t * 1.7 + 0.31 * i) % 1) + 1) % 1, 12);
          card(out, `gh${al}|${ph}|${i ? 1 : 0}`, 600, 1000, (pp) => { pp.g.globalAlpha = al; drawDog({ pose: "run", ph, tongue: false, mood: "brave" }, GHOST)(pp); }, Pk(SEW + x, y + 0.75, -3), 1.55, 2.58, { soft: true, yaw: 0 }); }
        for (let i = 0; i < 16; i++) { const g2 = (t * 0.9 + hh(i, 95)) % 1; card(out, `gs${q(0.8 * a0 * (1 - g2), 8)}`, 32, 32, (pp) => pp.ell(16, 16, 12, 12, `rgba(255,250,235,${q(0.8 * a0 * (1 - g2), 8)})`, 0), Pk(SEW + lead - 5 * hh(i, 96) - 0.8 * g2, 4.1 - 0.5 * g2 + 0.9 * hh(i, 97), -2.9), 0.08, 0.08, { soft: true }); } }
      void T_LATE; break;
    }
  }
  void [T_TWENTY, T_DUG, T_530, fxBurst, fxStars, CARD_K, thought, stampMark, FPS, mix, bodySide, bodyFront, fxPuff, fxDrum, pop];
  return out;
};
modern();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
