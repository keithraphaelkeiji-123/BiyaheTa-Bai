// "The 38-Minute War" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as TT from "./story";
const { T_38, T_AFTER, T_AIM, T_BET, T_BILL, T_BLUFF, T_BUDGE, T_CANNON, T_COLD, T_CROWNS, T_ELSE, T_GERMAN, T_GLASGOW, T_GUNS, T_HOURS, T_HURT, T_MEN, T_OVER, T_PACKS, T_PAL2, T_PAST, T_PICKED, T_PROBLEM, T_PULL, T_SEIZE, T_SENDS, T_SHELLS, T_SNEAK, T_SUDDEN, T_SUPP, T_TREATY, T_TWO, T_WATER } = TT;
import { FPS, SHOTS, V3, clamp01, smooth, lerp, lerp3, WY, Hb, Th, Of, Cb, SP, SHIPS, GLASGOW, THRUSH, shipX, gunAt, sinkK, burnK, poleK, khalidWalk, boatX, fleeX, FLAGPOLE, POLE_H, CLOCK, CONSUL_X, HOOK_FIRE, OPEN_FIRE, GLAS_FIRE, GLAS_HIT, POLE_HIT } from "./story";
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

export type Kind = "cruiser" | "gunboat" | "yacht" | "thrush" | "deckgun" | "cutter" | "dhow" | "cannon" | "pole" | "crate" | "shells" | "lantern";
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
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067", "#a8744e", "#8a5a3a", "#6a4430"];
/** our lead: Khalid: a big white turban with a gold band, a black beard, a plum robe with a gold sash */
const KHALID: Outfit = { cut: "plain", jacket: "#4a2440", pants: "#f6f2e8", boots: "#5a3a22", hat: "turban", cap: "#f6f2e8", sash: "#d8a838", dress: "#5a2a4a", beard: "#2a1e18", skin: SK[4] };
/** crowned: the jewelled turban (gold cloth, red band, an emerald) */
const KHALID_R: Outfit = { ...KHALID, cap: "#f2e2a8", sash: "#c8282a" };
const HAMUD: Outfit = { cut: "plain", jacket: "#e8e0d0", pants: "#f4f0e6", boots: "#5a3a22", hat: "turban", cap: "#eae4f2", sash: "#2a7a5a", dress: "#f4f0e6", beard: "#e0dcd4", skin: SK[4], build: "stout" };
const MAN = (v: number, rifle = true): Outfit => ({ cut: "tunic", jacket: ["#f2ece0", "#e8dcc4", "#f4f0e8"][v % 3], pants: "#f2ece0", boots: "#5a3a22", hat: v % 2 ? "kofia" : "turban", cap: v % 2 ? "#f6f2e8" : ["#f0e8d8", "#c8b890", "#e8e0f0"][v % 3], dress: ["#f2ece0", "#e8dcc4", "#f4f0e8"][v % 3], beard: v % 3 ? "#2a1e18" : undefined, rifle, skin: SK[4 + (v % 3)] });
const COURT = (v: number): Outfit => ({ ...MAN(v, false), dress: ["#f4f0e6", "#e8e2d4", "#f0e8dc"][v % 3], jacket: ["#3a2a3a", "#2a3a4a", "#4a3a2a"][v % 3] });
const CONSUL: Outfit = { cut: "coat", tie: "#2a3a5a", jacket: "#f2efe6", pants: "#f2efe6", boots: "#3a2a1a", hat: "hair", hair: "#7a5a3a", moustache: "#6a4a2a", buttons: "#e8e8e8", skin: SK[0] };
const RAWSON: Outfit = { cut: "uniform", jacket: "#1e2440", pants: "#1e2440", boots: "#1a1a1a", hat: "tricorne", cap: "#2a3468", hatB: "#e0b040", buttons: "#e0b040", sash: "#1e2440", beard: "#f0eee8", moustache: "#f0eee8", skin: SK[1], build: "stout" } as Outfit;
const SAILOR = (v: number): Outfit => ({ cut: "shirt", jacket: "#f4f2ea", pants: v % 2 ? "#f4f2ea" : "#24305a", boots: "#2a2020", hat: "cap", cap: v % 2 ? "#f6f6f2" : "#24305a", sash: "#24305a", skin: SK[v % 3], look: { capk: "sailor" } } as Outfit);
const OFFICER: Outfit = { cut: "uniform", jacket: "#1e2440", pants: "#f4f2ea", boots: "#1a1a1a", hat: "cap", cap: "#1e2440", buttons: "#e0b040", moustache: "#8a5a2a", skin: SK[0], look: { capk: "kepi" } } as Outfit;
const CLERK: Outfit = { cut: "vest", jacket: "#e8e2d2", pants: "#5a5a6a", boots: "#2a2020", hat: "hair", hair: "#3a2a22", buttons: "#c8a040", skin: SK[2] };
const GUARD: Outfit = { cut: "uniform", jacket: "#d8c8a0", pants: "#d8c8a0", boots: "#3a2a1a", hat: "cap", cap: "#f4f2ea", belt: "#5a3a22", buttons: "#e0b040", moustache: "#c8a060", rifle: true, skin: SK[1], look: { capk: "kepi" } } as Outfit;

// ---- drawings ----
type FlagK = "red" | "ensign" | "german" | "white";
const flagSrc = new Map<FlagK, HTMLCanvasElement>();
const flagFace = (k: FlagK) => {
  let c = flagSrc.get(k);
  if (c) return c;
  c = document.createElement("canvas"); c.width = 360; c.height = 240; const g = c.getContext("2d")!;
  if (k === "red") { g.fillStyle = "#d02a2a"; g.fillRect(0, 0, 360, 240); g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(0, 180, 360, 60); }
  else if (k === "german") { for (let i = 0; i < 3; i++) { g.fillStyle = ["#1a1a1e", "#f4f0e8", "#d02a2a"][i]; g.fillRect(0, i * 80, 360, 80); } }
  else if (k === "white") { g.fillStyle = "#f8f6f0"; g.fillRect(0, 0, 360, 240); }
  else { // the white ensign: a red cross on white, a small union canton
    g.fillStyle = "#f8f6f0"; g.fillRect(0, 0, 360, 240); g.fillStyle = "#c8282a"; g.fillRect(0, 100, 360, 40); g.fillRect(160, 0, 40, 240);
    g.fillStyle = "#1e2a6a"; g.fillRect(0, 0, 160, 100); g.strokeStyle = "#f8f6f0"; g.lineWidth = 16; g.beginPath(); g.moveTo(0, 0); g.lineTo(160, 100); g.moveTo(160, 0); g.lineTo(0, 100); g.stroke();
    g.strokeStyle = "#c8282a"; g.lineWidth = 6; g.stroke(); g.fillStyle = "#f8f6f0"; g.fillRect(64, 0, 32, 100); g.fillRect(0, 34, 160, 32); g.fillStyle = "#c8282a"; g.fillRect(70, 0, 20, 100); g.fillRect(0, 40, 160, 20); }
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
const smokeBall = (p: Pen) => { p.ell(150, 160, 120, 110, "#e8e6e2", 0); p.ell(110, 130, 70, 60, "#f6f4f0", 0); p.ell(200, 190, 70, 60, "#d4d2ce", 0); };
const darkSmoke = (p: Pen) => { p.ell(150, 160, 120, 110, "#5a5650", 0); p.ell(110, 130, 70, 60, "#6e6a64", 0); p.ell(200, 190, 70, 60, "#4a4642", 0); };
/** a flame tongue, 200 x 300, k = flicker phase */
const flame = (k: number) => (p: Pen) => { const w = 12 * Math.sin(k * 6.28); p.poly([[30, 295], [55 + w, 150], [85, 205], [100 - w, 20], [122, 185], [152 + w, 100], [172, 295]], "#ff7a1a", 6); p.poly([[62, 295], [92 - w, 165], [110, 215], [132 + w, 150], [142, 295]], "#ffe070", 0); };
/** a teacup on its saucer, 240 x 200 */
const teacup = (p: Pen) => { p.ell(120, 170, 100, 22, "#f4f2ec", 6); p.poly([[50, 70], [190, 70], [170, 160], [70, 160]], "#f4f2ec", 7); p.ell(120, 70, 70, 14, "#8a4a2a", 5); p.arc(200, 110, 26, 28, -80, 100, 9, "#f4f2ec"); p.stroke([[60, 100], [180, 100]], 6, "#2a5a9a"); };
/** a breakfast plate: a fried egg, toast and a sausage, 300 x 160 */
const breakfast = (p: Pen) => { p.ell(150, 90, 140, 60, "#f4f2ec", 7); p.ell(150, 90, 110, 44, "#e8e6e0", 0); p.ell(110, 88, 48, 28, "#fbfaf4", 4); p.ell(112, 84, 18, 14, "#f6b020", 3);
  p.poly([[160, 60], [230, 64], [226, 112], [158, 108]], "#d89a4a", 5); p.ell(196, 118, 34, 12, "#8a3a2a", 4); };
/** a wisp of steam */
const steam = (k: number) => (p: Pen) => { const pts: [number, number][] = []; for (let j = 0; j < 12; j++) pts.push([100 + 22 * Math.sin(j * 0.9 + k * 6), 280 - j * 22]); p.stroke(pts, 16 - 8 * k, "#f4f2ee"); };
const gull = (ph: number) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 12, "#f8f8f4"); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 4, "#3a3a44"); };
const crow = (ph: number) => (p: Pen) => { const w = 34 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 70], [130, 60], [180, 60 - w]], 12, "#1e1e24"); };
const motionL = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 14 * (i % 2), 30 + i * 46], [280 - 40 * (i % 2), 30 + i * 46]], 9, "#f4f0e4"); };
const sparkle = (k: number) => (p: Pen) => { const r = 120 * (0.6 + 0.4 * Math.sin(k * Math.PI)); p.poly([[150, 150 - r], [168, 132], [150 + r, 150], [168, 168], [150, 150 + r], [132, 168], [150 - r, 150], [132, 132]], "#fff6c0", 6); };
/** a document: title, lines, a seal (ink text lives on the object) */
const docDraw = (title: string, sub: string, seal: string, lines = 6, red = "") => (p: Pen) => {
  p.poly([[14, 14], [586, 10], [590, 790], [10, 786]], "#f4ead0", 8);
  label(p, title, 300, 90, 64, "#2a1e1a", "serif", 520); if (sub) label(p, sub, 300, 156, 32, "#4a3a2a", "serif", 520);
  for (let i = 0; i < lines; i++) p.stroke([[70, 230 + i * 44], [530 - (i % 3) * 40, 230 + i * 44]], 5, "#9a8a7a");
  if (red) label(p, red, 300, 230 + lines * 44 + 40, 58, "#b8282e", "serif", 520);
  if (seal) { p.ell(470, 690, 60, 60, seal, 6); p.ell(470, 690, 36, 36, null, 4); }
  const sig: [number, number][] = []; for (let i = 0; i < 26; i++) { const u = i / 25; sig.push([90 + u * 220, 700 - 22 * Math.sin(u * 17) - 10 * Math.cos(u * 7)]); } p.stroke(sig, 5, "#1a1a3a");
};
const treatyDoc = docDraw("TREATY", "Zanzibar, 1886", "#c8282a", 7);
const ultimatum = docDraw("ULTIMATUM", "H.M.S. St George", "#c8282a", 5, "BY 9 A.M.");
/** the bill for the shells: a long paper; k 0..1 = how far it has unrolled; shells drawn as little icons */
const billDraw = (k: number) => (p: Pen) => {
  const H = 160 + 1040 * k;
  p.poly([[20, 20], [580, 20], [580, H], [20, H]], "#f6efd8", 8);
  label(p, "BILL", 300, 90, 76, "#2a1e1a", "serif", 400);
  for (let i = 0; i < 12; i++) { const y = 190 + i * 76; if (y > H - 120) break;
    p.poly([[70, y - 16], [118, y - 16], [128, y], [118, y + 16], [70, y + 16]], "#d8a838", 4); p.stroke([[150, y], [430, y]], 5, "#9a8a7a"); label(p, "£", 490, y, 40, "#2a1e1a", "serif", 80); }
  if (k > 0.97) { p.stroke([[60, H - 110], [540, H - 110]], 7, "#2a1e1a"); label(p, "TOTAL £ £ £", 300, H - 60, 54, "#b8282e", "serif", 500); }
  p.ell(300, H, 280, 26, "#e8dfc4", 6);
};
/** a clock hand set for the tower (h = hour 0..12, m = minute), 512 x 512 */
const handsDraw = (hh: number, mm: number) => (p: Pen) => {
  const ah = ((hh % 12) + mm / 60) / 12 * Math.PI * 2 - Math.PI / 2, am = (mm / 60) * Math.PI * 2 - Math.PI / 2;
  p.g.lineCap = "round"; p.stroke([[256, 256], [256 + 120 * Math.cos(ah), 256 + 120 * Math.sin(ah)]], 26, "#1e1e22"); p.stroke([[256, 256], [256 + 190 * Math.cos(am), 256 + 190 * Math.sin(am)]], 16, "#1e1e22"); p.ell(256, 256, 18, 18, "#c8a040", 4);
};
/** a pocket watch on its chain, 400 x 520 (hh:mm) */
const watchDraw = (hh: number, mm: number) => (p: Pen) => {
  p.stroke([[200, 20], [170, 60], [200, 110]], 8, "#d8b040"); p.ell(200, 120, 26, 20, "#d8b040", 6);
  p.ell(200, 310, 180, 180, "#d8b040", 9); p.ell(200, 310, 150, 150, "#fbf8ee", 5);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.ell(200 + 122 * Math.cos(a), 310 + 122 * Math.sin(a), 8, 8, "#1e1e22", 0); }
  const ah = ((hh % 12) + mm / 60) / 12 * Math.PI * 2 - Math.PI / 2, am = (mm / 60) * Math.PI * 2 - Math.PI / 2;
  p.g.lineCap = "round"; p.stroke([[200, 310], [200 + 70 * Math.cos(ah), 310 + 70 * Math.sin(ah)]], 14, "#1e1e22"); p.stroke([[200, 310], [200 + 112 * Math.cos(am), 310 + 112 * Math.sin(am)]], 9, "#1e1e22");
  p.ell(200, 310, 10, 10, "#c8a040", 3); p.stroke([[110, 210], [150, 180]], 10, "#ffffff");
};
/** a falling shell streak (tracer smoke), 600 x 120 */
const streak = (p: Pen) => { p.stroke([[20, 60], [560, 60]], 16, "rgba(240,238,230,0.9)"); p.ell(570, 60, 24, 16, "#ffd060", 4); };
/** a water splash (shell / sinking), 600 x 600, t 0..1 */
const splash = (t: number) => (p: Pen) => { const rise = Math.sin(Math.min(1, t * 1.3) * Math.PI), c = 300;
  if (rise > 0.02) { const pts: [number, number][] = []; for (let i = 0; i < 15; i++) pts.push([c - 230 + (460 * i) / 14, 560 - (i % 2 ? 380 : 220) * rise * (0.7 + 0.3 * Math.sin(i * 1.9))]); p.poly([...pts, [c + 230, 580], [c - 230, 580]], "#e8f4fa", 8); p.ell(c, 570, 250, 34, "#bfe0ee", 6); }
  for (let i = 0; i < 10; i++) { const a = Math.PI * (1.08 + (0.84 * i) / 9), d = 90 + 300 * t, x = c + d * Math.cos(a), y = 500 + d * Math.sin(a) + 460 * t * t; if (y < 590) p.ell(x, y, 16 * (1 - t) + 6, 20 * (1 - t) + 6, "#e8f4fa", 4); } };
/** an explosion on the palace: a fireball with debris, 600 x 600, t 0..1 */
const blast = (t: number) => (p: Pen) => { const r = 60 + 240 * Math.min(1, t * 1.8), a = 1 - t;
  if (a > 0.05) { p.g.globalAlpha = Math.min(1, a * 1.5); p.ell(300, 300, r, r * 0.9, "#ff9a30", 0); p.ell(300, 300, r * 0.62, r * 0.55, "#ffe070", 0); p.g.globalAlpha = 1; }
  for (let i = 0; i < 9; i++) { const ang = (i / 9) * Math.PI * 2 + 0.3, d = 80 + 260 * t; p.poly([[300 + d * Math.cos(ang), 300 + d * Math.sin(ang) + 200 * t * t], [314 + d * Math.cos(ang), 290 + d * Math.sin(ang) + 200 * t * t], [306 + d * Math.cos(ang), 316 + d * Math.sin(ang) + 200 * t * t]], "#5a4a3a", 4); } };
/** an oar, 60 x 600 (blade at the bottom) */
const oar = (p: Pen) => { p.stroke([[30, 10], [30, 470]], 12, "#c8a070"); p.poly([[14, 460], [46, 460], [50, 590], [10, 590]], "#c8a070", 6); };
/** a sling across the chest, 300 x 300 */
const sling = (p: Pen) => { p.poly([[40, 120], [260, 90], [250, 190], [60, 220]], "#dfe8f2", 7); p.stroke([[70, 160], [240, 140]], 4, "#c8c0b0"); };
/** a red cross bandage roll / medical bag, 240 x 200 */
const medBag = (p: Pen) => { p.poly([[20, 60], [220, 60], [220, 190], [20, 190]], "#f4f2ea", 7); p.poly([[100, 80], [140, 80], [140, 110], [170, 110], [170, 145], [140, 145], [140, 175], [100, 175], [100, 145], [70, 145], [70, 110], [100, 110]], "#c8282a", 3); p.arc(120, 60, 50, 36, 180, 360, 9, "#5a3a22"); };
/** a dropped rifle, 600 x 100 */
const rifleFlat = (p: Pen) => { p.stroke([[30, 50], [560, 50]], 12, "#8d949c"); p.poly([[20, 36], [190, 40], [200, 70], [30, 80]], "#7a4b2a", 5); };
/** a lifebuoy, 220 x 220 */
const lifebuoy = (p: Pen) => { p.ell(110, 110, 96, 96, "#f4f2ea", 8); p.ell(110, 110, 50, 50, "#3a6a8a", 6); for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + 0.4; p.poly([[110 + 52 * Math.cos(a), 110 + 52 * Math.sin(a)], [110 + 94 * Math.cos(a), 110 + 94 * Math.sin(a)], [110 + 94 * Math.cos(a + 0.4), 110 + 94 * Math.sin(a + 0.4)], [110 + 52 * Math.cos(a + 0.4), 110 + 52 * Math.sin(a + 0.4)]], "#d84a2a", 0); } };
const quill = (p: Pen) => { p.poly([[40, 340], [30, 120], [10, 30], [50, 10], [60, 120], [44, 340]], "#f4f2ec", 5); p.stroke([[40, 30], [42, 345]], 4, "#8a8478"); };
/** a jewelled turban held up in two hands, 400 x 300 */
const jewelTurban = (p: Pen) => { p.ell(200, 170, 170, 110, "#f2e2a8", 8); for (let k = 0; k < 4; k++) p.stroke([[50, 210 - k * 34], [350, 150 - k * 34]], 6, "#d8c890"); p.stroke([[34, 220], [366, 220]], 22, "#c8282a"); p.ell(200, 200, 26, 30, "#2ab07a", 5); p.ell(194, 190, 8, 9, "#c8ffe8", 0); };
const tear = (p: Pen) => p.ell(50, 60, 22, 30, "#9fd4ff", 4);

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
  /** a flag card: hoist at `at`, streaming along +x / -x (plane in x-y) or -z (yaw pi/2); w metres wide */
  const flagAt = (k: FlagK, at: V3, w: number, along: "x" | "-x" | "-z" = "x", rate = 1.3, seed = 0) => {
    const ph = PH(t + seed, rate, 8), c: V3 = along === "x" ? [at[0] + w / 2, at[1] - w * 0.33, at[2]] : along === "-x" ? [at[0] - w / 2, at[1] - w * 0.33, at[2]] : [at[0], at[1] - w * 0.33, at[2] - w / 2];
    card(out, `flag${k}${ph}`, 400, 280, flag(k, ph), c, along === "-x" ? -w : w, w * 0.7, { yaw: along === "-z" ? Math.PI / 2 : 0 });
  };
  const gulls = (cx: number, cy: number, cz: number, n = 3, r = 9, dark = false) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `${dark ? "crow" : "gull"}${ph}`, 200, 120, dark ? crow(ph) : gull(ph), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], 0.8, 0.48); } };
  const puff = (key: string, at: V3, age: number, life: number, size: number, dark = false) => { if (age < 0 || age > life) return; if (Math.hypot(cam.pos.x - at[0], cam.pos.y - at[1], cam.pos.z - at[2]) < size * 1.6) return; const k = age / life; card(out, `${key}${Math.round(k * 10)}`, 300, 300, dark ? darkSmoke : smokeBall, [at[0], at[1] + 1.2 * k * size, at[2]], size * (0.4 + 0.8 * k), size * (0.4 + 0.8 * k), { soft: true }); };
  const burst = (key: string, at: V3, t0: number, size: number, life = 0.22, c = "#ffd060") => { if (t > t0 - 0.02 && t < t0 + life) card(out, `${key}${Math.round((t - t0) * 30)}`, 500, 500, (p) => fxBurst(p, clamp01((t - t0) / life), c, 12, 40, 240), at, size, size); };
  // ---- the fleet, the yacht, the palace flag and the dhows: shared by every harbour shot ----
  const sink = sinkK(t);
  const fleet = (smokeOn = true) => {
    SHIPS.forEach((sh, i) => {
      const x = shipX(sh, t), k = i === 0 ? "thrush" : sh.kind;
      veh(k as Kind, `${sh.L}`, [x, WY, sh.z], -Math.PI / 2, { roll: 0.004 * Math.sin(t * 0.9 + i) });
      // funnel smoke drifting aft (+x), the white ensign at the stern
      if (smokeOn) { const nf = sh.kind === "cruiser" ? 2 : 1; for (let f2 = 0; f2 < nf; f2++) { const fz = sh.kind === "cruiser" ? (f2 ? -sh.L * 0.15 : -sh.L * 0.04) : -sh.L * 0.06, top = SP(sh, t, 0, sh.deck + 2 + (sh.kind === "cruiser" ? 7.5 : 6.2), fz);
        for (let j = 0; j < 4; j++) { const age = ((t * 0.5 + j * 0.25 + i * 0.13) % 1); card(out, `fs${Math.round(age * 10)}`, 300, 300, darkSmoke, [top[0] + 6 * age + 0.6, top[1] + 0.8 + 2.4 * age, top[2] + 0.4 * Math.sin(j)], 1.6 + 3 * age, 1.6 + 3 * age, { soft: true }); } } }
      flagAt("ensign", SP(sh, t, 0, sh.deck + 4.4, -sh.L / 2 - 0.2), sh.kind === "cruiser" ? 2.6 : 2.0, "x", 1.0, i * 0.3);
    });
  };
  const glasgow = () => {
    const g2 = GLASGOW, y = WY - 2.6 * sink, roll = -0.12 * sink;
    veh("yacht", `${g2.L}`, [g2.x, y, g2.z], -Math.PI / 2, { roll: roll + 0.006 * Math.sin(t), pitch: 0.03 * sink });
    if (sink < 0.95) flagAt("red", [g2.x + g2.L / 2 + 0.3, y + g2.deck + 4.2, g2.z], 1.6, "x", 1.1);
    flagAt("red", [g2.x - g2.L * 0.22 + 0.2, y + g2.deck + 15, g2.z], 1.3, "x", 1.4, 0.5);
  };
  const poleAndFlag = () => {
    const k = poleK(t), ang = -1.45 * k;
    veh("pole", "", Hb(...FLAGPOLE), 0, { roll: ang });
    const tip: V3 = Hb(FLAGPOLE[0] - Math.sin(ang) * POLE_H * 0.98, Math.cos(ang) * POLE_H * 0.98, FLAGPOLE[2]);
    if (k < 0.98) flagAt("red", tip, 3.4, "x", 1.0); else card(out, "flagDown", 400, 280, flag("red", 0.25), [tip[0] - 1.6, 0.12, tip[2] + 0.4], 3.2, 2.2, { flat: true, rot: 0.3 });
  };
  const dhows = () => { for (const [x, z, c, yaw] of [[-40, 14, "#2a6a5a", -1.2], [-62, 30, "#8a3a2a", -1.7], [24, 18, "#3a4a7a", -1.9], [38, 36, "#6a5a2a", -1.4], [-80, 50, "#2a6a5a", -1.6]] as const) veh("dhow", c, Hb(x, WY, z), yaw, { roll: 0.02 * Math.sin(t * 1.1 + x) }); };
  const fire = (k: number, big: boolean) => {
    // flames and smoke columns over the palace (front at z -14) once the shelling starts
    if (k <= 0) return;
    for (let j = 0; j < (big ? 9 : 5); j++) { const x = -12 + j * 3, y = 4 + (j % 3) * 4.4, ph = PH(t + j * 0.17, 3, 6), s2 = (1.6 + 1.6 * k) * (big ? 1.2 : 1); card(out, `fl${ph}`, 200, 300, flame(ph), Hb(x, y + 0.5 * s2, -13.2), s2, s2 * 1.5); }
    for (let j = 0; j < (big ? 7 : 4); j++) { const age = ((t * 0.18 + j * 0.14) % 1), x = -10 + j * 3.6 + 4 * age; card(out, `bs${Math.round(age * 10)}`, 300, 300, darkSmoke, Hb(x, 12 + 22 * age * k, -16 - 3 * age), (5 + 10 * age) * k, (5 + 10 * age) * k, { soft: true }); }
  };
  const shellsAt = (t0: number, from: V3, to: V3, dur = 0.7) => { if (t < t0 || t > t0 + dur) return; const u = (t - t0) / dur, p = lerp3(from, to, u); card(out, "shell", 600, 120, streak, [p[0], p[1] + 6 * Math.sin(Math.PI * u), p[2]], 3.0, 0.6, { yaw: Math.atan2(-(to[2] - from[2]), to[0] - from[0]) }); };
  const sit = (expr: Expr, extra: Partial<FrontOpts> = {}): FrontOpts => ({ mode: "sit", expr, ...extra });
  const harbourLife = () => { dhows(); gulls(-6, 16, 10, 3, 14); };

  switch (id) {
    case 1: {
      // hook: low on the Thrush's deck by the breakfast crate; the bow gun fires at the palace; the teacup jumps
      fleet(); glasgow(); poleAndFlag(); dhows();
      const g = gunAt(t), crate: V3 = [g[0] + 1.35, g[1], g[2] + 1.15];
      veh("deckgun", "", g, Math.PI - 0.08, { s: 1.0 });
      veh("crate", "", crate, 0.4);
      const jump = t > HOOK_FIRE ? Math.max(0, Math.sin(Math.min(1, (t - HOOK_FIRE) / 0.3) * Math.PI)) * 0.18 : 0;
      card(out, "cup", 240, 200, teacup, [crate[0] - 0.12, crate[1] + 0.73 + jump, crate[2] - 0.05], 0.22, 0.18, { rot: t > HOOK_FIRE ? 0.25 * Math.sin((t - HOOK_FIRE) * 18) * Math.exp(-(t - HOOK_FIRE) * 4) : 0 });
      card(out, "plate", 300, 160, breakfast, [crate[0] + 0.2, crate[1] + 0.645, crate[2] + 0.05], 0.38, 0.38, { flat: true });
      if (t < HOOK_FIRE) for (let j = 0; j < 2; j++) { const k = ((t * 0.6 + j * 0.5) % 1); card(out, `stm${Math.floor(k * 8)}`, 200, 300, steam(k), [crate[0] - 0.12, crate[1] + 0.95 + 0.3 * k, crate[2] - 0.05], 0.14, 0.22, { soft: true }); }
      const muzzle: V3 = [g[0] + 0.25, g[1] + 0.9, g[2] - 3.2];
      burst("mf", muzzle, HOOK_FIRE, 3.0);
      for (let j = 0; j < 4; j++) puff(`gs${j}`, [muzzle[0] + 0.3 * j, muzzle[1] + 0.1 * j, muzzle[2] - 1.2 * j], t - HOOK_FIRE - 0.03 * j, 2.4, 2.6 + 0.5 * j);
      P({ i: 30, o: SAILOR(0), key: "sl0", at: [g[0] - 1.3, g[1], g[2] - 0.6], fo: stand(ex<Expr>(t, [0, "stern"], [HOOK_FIRE, "shock"], [HOOK_FIRE + 0.5, "grin"]), { tilt: t > HOOK_FIRE ? -0.08 : 0 }) });
      P({ i: 31, o: SAILOR(1), key: "sl1", at: [g[0] + 1.4, g[1], g[2] - 0.9], fo: stand(ex<Expr>(t, [0, "neutral"], [HOOK_FIRE, "shock"])) });
      break;
    }
    case 2: {
      // close: a sailor and his breakfast at the rail; the palace far behind already smoking
      fleet(false); glasgow(); poleAndFlag(); dhows(); fire(0.4, false);
      const at = SP(THRUSH, 3, -2.3, THRUSH.deck, 6.5);
      P({ i: 32, o: SAILOR(1), key: "sl1", at, fo: stand(ex<Expr>(t, [0, "smile"], [T_OVER, "grin"], [T_COLD - 0.3, "smile_closed"]), { prop: "plate", headTilt: 0.05 * Math.sin(t * 3), tilt: 0.02 * Math.sin(t * 2) }) });
      for (let j = 0; j < 2; j++) { const k = ((t * 0.5 + j * 0.5) % 1); card(out, `stm${Math.floor(k * 8)}`, 200, 300, steam(k), near(at, 1.32 + 0.25 * k, 0.28, 0.3), 0.14, 0.22, { soft: true }); }
      P({ i: 33, o: SAILOR(0), key: "sl0", at: SP(THRUSH, 3, -1.7, THRUSH.deck, 3.2), fo: stand("laugh", { prop: "cup" }) });
      gulls(-4, 12, 40, 2, 6);
      break;
    }
    case 3: {
      // aerial: the waterfront in the morning; dhows, the yacht, the palace flag
      glasgow(); poleAndFlag(); harbourLife();
      for (let k = 0; k < 8; k++) walker(40 + k, k % 2 ? MAN(k, false) : COURT(k), k % 2 ? `m${k % 3}` : `c${k % 3}`, Hb(-40 + ((t * 1.2 + k * 11) % 90), 0, -2.6 - (k % 3) * 0.9), 1, 0, "smile", 1.3);
      break;
    }
    case 4: {
      // low key: the empty throne; mourners bow their heads; a lantern sways
      for (let k = 0; k < 5; k++) { const x = -2.4 + k * 1.2, z = 1.4 + (k % 2) * 0.7; P({ i: 50 + k, o: COURT(k), key: `c${k % 3}`, at: Th(x, 0, z), fo: stand(ex<Expr>(t, [0, "sad"], [T_SUDDEN + 0.1 * k, "teary"]), { headTilt: -0.12 - 0.02 * Math.sin(t * 1.5 + k) }) }); }
      if (t > T_HOURS - 0.2) { const u = clamp01((t - T_HOURS + 0.2) / 0.6); P({ i: 1, o: KHALID, key: "kh", at: Th(-4.6 + 1.6 * u, 0, -4.5 + 1.4 * u), fo: stand(ex<Expr>(t, [0, "stern"], [T_HOURS + 0.3, "grin"]), { headTilt: 0.05 }) }); }
      card(out, "tear", 100, 120, tear, near(Th(-0.0, 0, 1.4), 1.55, 0.12), 0.05, 0.06);
      break;
    }
    case 5: {
      // tracking: Khalid storms through the courtyard gate with armed men behind him, pointing at the palace
      glasgow(); poleAndFlag(); dhows();
      const k = khalidWalk(t), dx = 0.55, dz = -0.83;
      walker(1, KHALID, "kh", k, dx, dz, ex<Expr>(t, [0, "stern"], [T_SEIZE, "angry"]), 1.7, "march");
      if (t > T_SEIZE) card(out, "khpoint", 300, 220, motionL, near(k, 1.4, 0.4, 0.1), 0.4, 0.26, { soft: true });
      for (let j = 0; j < 6; j++) { const kk = khalidWalk(t - 0.2 - 0.28 * j), fp: V3 = [kk[0] + 0.9 + 0.8 * (j % 3), 0, kk[2] + 0.3]; if (Math.hypot(cam.pos.x - fp[0], cam.pos.z - fp[2]) < 3.2) continue; walker(60 + j, MAN(j), `m${j % 3}`, fp, dx, dz, ex<Expr>(t, [0, "stern"], [T_SEIZE + 0.1 * j, "angry"]), 1.7, "march"); }
      for (let j = 0; j < 2; j++) P({ i: 70 + j, o: COURT(j + 1), key: `c${(j + 1) % 3}`, at: Hb(-2 + 3 * j, 0, -12.6), fo: stand(ex<Expr>(t, [0, "neutral"], [T_SEIZE + 0.2, "shock"]), { tilt: -0.06 }) });
      break;
    }
    case 6: {
      // low hero: Khalid sits on the throne; a servant lifts the jewelled turban onto his head on "crowns himself"
      const on = t > T_CROWNS - 0.05;
      P({ i: 1, o: on ? KHALID_R : KHALID, key: on ? "khr" : "kh", at: Th(0, 0.62, 4.12), fo: sit(ex<Expr>(t, [0, "proud"], [T_CROWNS, "grin"]), { headTilt: on ? 0.0 : 0.04, wave: on ? 0.8 : 0 }) });
      const lift = clamp01((t - 11.4) / 0.55);
      if (!on) { card(out, "jturban", 400, 300, jewelTurban, Th(0.05, 2.45 + 0.6 * (1 - lift), 4.0), 0.55, 0.42); P({ i: 72, o: COURT(0), key: "c0", at: Th(0.95, 0.44, 3.9), fo: stand("smile", { prop: "hold" }) }); }
      else { P({ i: 72, o: COURT(0), key: "c0", at: Th(1.05, 0.44, 3.85), fo: stand("smile", { tilt: -0.1 }) }); if (t < T_CROWNS + 0.4) card(out, `spk${PH(t, 4, 4)}`, 300, 300, sparkle(PH(t, 4, 4)), Th(0.0, 2.55, 3.95), 0.5, 0.5); }
      for (let k = 0; k < 4; k++) P({ i: 73 + k, o: MAN(k), key: `m${k % 3}`, at: Th(-2.8 + (k % 2) * 5.6, 0, 1.2 + Math.floor(k / 2) * 1.6), fo: stand(ex<Expr>(t, [0, "stern"], [T_CROWNS + 0.1 * k, "laugh"]), { wave: t > T_CROWNS ? 0.6 + 0.3 * Math.sin(t * 8 + k) : 0 }) });
      break;
    }
    case 7: {
      // the British consul at his desk taps the treaty: "by treaty"
      P({ i: 2, o: CONSUL, key: "con", at: Of(0, 0, 1.0), fo: sit(ex<Expr>(t, [0, "stern"], [T_PROBLEM, "nervous"], [T_TREATY, "stern"]), { prop: "point", headTilt: -0.06 }) });
      const tap = t > T_TREATY ? Math.abs(Math.sin((t - T_TREATY) * 9)) * 0.02 : 0;
      card(out, "treaty", 600, 800, treatyDoc, Of(0.1, 0.815 + tap * 0.2, 0.05), 0.48, 0.64, { flat: true, rot: Math.PI + 0.08 });
      card(out, "quill", 80, 360, quill, Of(-0.6, 0.98, 0.3), 0.06, 0.28, { rot: 0.5 });
      flagAt("ensign", Of(-3.6, 2.75, 4.2), 0.9, "x", 0.6);
      break;
    }
    case 8: {
      // the consul presents Hamud, Britain's choice, by the window; Hamud bows politely
      P({ i: 2, o: CONSUL, key: "con", at: Of(0.9, 0, 2.6), fo: stand(ex<Expr>(t, [0, "neutral"], [T_PICKED, "smile"]), { prop: t > T_PICKED - 0.2 ? "point" : undefined, tilt: 0.03 }) });
      P({ i: 3, o: HAMUD, key: "ham", at: Of(-0.9, 0, 3.2), fo: stand(ex<Expr>(t, [0, "smile_closed"], [T_ELSE, "smile"]), { headTilt: t > T_ELSE ? -0.08 : 0, tilt: t > T_ELSE ? 0.06 : 0 }) });
      P({ i: 4, o: OFFICER, key: "off", at: Of(2.6, 0, 3.6), fo: stand("neutral") });
      flagAt("ensign", Of(-3.6, 2.75, 4.2), 0.9, "x", 0.6);
      break;
    }
    case 9: {
      // the five warships steam in from the east, smoke streaming
      fleet(); glasgow(); poleAndFlag(); harbourLife();
      for (const sh of SHIPS) if (t > 17 && t < 21.6) { const b = SP(sh, t, 0, 0.3, sh.L / 2 + 0.5); card(out, `bw${PH(t, 2, 4)}`, 600, 600, splash(0.3 + 0.1 * PH(t, 2, 4)), [b[0] - 0.5, b[1] + 0.4, b[2]], 3.2, 2.2); }
      break;
    }
    case 10: {
      // over the gun's breech: it swings from the bow onto the palace on "aim"
      fleet(); glasgow(); poleAndFlag(); dhows();
      const g = gunAt(t), sw = smooth((t - T_AIM + 0.2) / 0.9);
      veh("deckgun", "", g, -Math.PI / 2 - (Math.PI / 2 - 0.08) * sw, { s: 1.0 });
      P({ i: 34, o: SAILOR(0), key: "sl0", at: [g[0] + 1.5, g[1], g[2] - 0.5], fo: stand(ex<Expr>(t, [0, "stern"], [T_GUNS, "grin"]), { prop: "hold", tilt: 0.04 * Math.sin(t * 3) }) });
      P({ i: 35, o: OFFICER, key: "off", at: [g[0] - 1.5, g[1], g[2] + 0.4], fo: stand("stern", { prop: t > T_PAL2 - 0.3 ? "point" : undefined }) });
      break;
    }
    case 11: {
      // the admiral's cabin by lamplight: Rawson writes, the quill scratching; he stamps it with the seal on "message"
      P({ i: 5, o: RAWSON, key: "raw", at: Cb(0, 0.32, 0.72), fo: sit(ex<Expr>(t, [0, "stern"], [T_SENDS, "proud"]), { headTilt: -0.07 + 0.02 * Math.sin(t * 4) }), grab: [Cb(0.24 + 0.03 * Math.sin(t * 14), 0.93, 0.3)] });
      card(out, "ultD", 600, 800, ultimatum, Cb(0.05, 0.815, 0.2), 0.36, 0.48, { flat: true, rot: Math.PI - 0.1 });
      card(out, "quill", 80, 360, quill, Cb(0.2 + 0.03 * Math.sin(t * 14), 1.0, 0.3), 0.06, 0.28, { rot: 0.6 + 0.12 * Math.sin(t * 14) });
      break;
    }
    case 12: {
      // macro: the ultimatum reads BY 9 A.M.; then tilt up to the clock
      card(out, "ultD", 600, 800, ultimatum, Cb(0.05, 0.815, 0.2), 0.36, 0.48, { flat: true, rot: Math.PI - 0.1 });
      card(out, "seal", 200, 200, (p) => { p.ell(100, 100, 80, 80, "#b8202a", 8); p.ell(100, 100, 50, 50, null, 5); }, Cb(0.15, 0.82, 0.02), 0.09, 0.09, { flat: true });
      break;
    }
    case 13: {
      // Khalid on the veranda, arms folded; the ultimatum flutters down; he shakes his head on "budge"
      glasgow(); poleAndFlag(); dhows();
      const at = Hb(-3.2, 4.6, -12.6);
      P({ i: 1, o: KHALID, key: "kh", at, fo: stand(ex<Expr>(t, [0, "stern"], [T_BUDGE, "proud"], [T_PACKS, "grin"]), { prop: "hug", headTilt: t > T_BUDGE && t < T_BUDGE + 0.6 ? 0.12 * Math.sin((t - T_BUDGE) * 18) : 0 }) });
      const fall = clamp01((t - 28.4) / 1.4);
      card(out, "ultF", 600, 800, ultimatum, [-3.0 + 0.6 * Math.sin(fall * 6), 5.6 - 5.3 * fall, -11.2 + 1.2 * fall], 0.32, 0.42, { rot: 2.5 * fall });
      for (let k = 0; k < 2; k++) P({ i: 80 + k, o: MAN(k), key: `m${k}`, at: Hb(-6 + 6 * k, 4.6, -12.9), fo: stand("stern") });
      break;
    }
    case 14: {
      // high: the courtyard fills: men with rifles stream in, old cannons are rolled to the wall
      glasgow(); poleAndFlag(); dhows();
      for (let k = 0; k < 26; k++) { const row = k % 4, col = Math.floor(k / 4), arrive = 29.6 + 0.1 * k, u = clamp01((t - arrive) / 1.4);
        const x = -3 + col * 1.5 + (row % 2) * 0.7, z = -5.8 - row * 1.8;
        if (u < 1) walker(90 + k, MAN(k), `m${k % 3}`, Hb(lerp(-7, x, u), 0, lerp(-2.4, z, u)), x + 7, z + 2.4, "stern", 1.8, "march");
        else P({ i: 90 + k, o: MAN(k), key: `m${k % 3}`, at: Hb(x, 0, z), fo: stand(ex<Expr>(t, [0, "stern"], [T_MEN, "proud"]), { tilt: 0.03 * Math.sin(t * 2 + k) }) }); }
      for (let k = 0; k < 3; k++) { const u = clamp01((t - T_CANNON + 1.7 - 0.2 * k) / 1.2); const cx = lerp(-9.5, -4 + 5 * k, u); veh("cannon", "#3a3a3e", Hb(cx, 0, -3.3), 0); if (u > 0 && u < 1) P({ i: 120 + k, o: MAN(k + 1, false), key: `mu${k}`, at: Hb(cx - 1.4, 0, -3.9), fo: stand("pained", { prop: "hold", tilt: 0.18 }) }); }
      break;
    }
    case 15: {
      // the royal yacht Glasgow at her mooring under the red flag; her crew load her little gun
      glasgow(); poleAndFlag(); harbourLife(); fleet(false);
      for (let k = 0; k < 3; k++) P({ i: 130 + k, o: MAN(k, false), key: `mu${k}`, at: SP(GLASGOW, t, -1.4 + 1.2 * (k % 2), GLASGOW.deck, 9 - k * 6), fo: stand(ex<Expr>(t, [0, "neutral"], [T_GLASGOW, "proud"]), { prop: k === 1 ? "hold" : undefined }) });
      break;
    }
    case 16: {
      // night before, by lamplight: Khalid lounges on the cushions and laughs off the threat with a wave
      P({ i: 1, o: KHALID_R, key: "khr", at: Th(-0.05, 0.62, 4.12), fo: sit(ex<Expr>(t, [0, "grin"], [T_BET, "laugh"], [T_BLUFF, "proud"]), { wave: 0.5 + 0.4 * Math.sin(t * 7), headTilt: 0.06 * Math.sin(t * 5) }) });
      P({ i: 72, o: COURT(1), key: "c1", at: Th(1.3, 0.44, 3.8), fo: stand(ex<Expr>(t, [0, "nervous"], [T_BLUFF, "laugh"]), { prop: "cup" }) });
      break;
    }
    case 17: {
      // the clock tower: nine o'clock, then the minute hand ticks to two past; crows lift off the tower
      poleAndFlag();
      const mm = t < T_TWO - 0.1 ? 0 : t < T_PAST ? 1 : 2;
      card(out, `hands9_${mm}`, 512, 512, handsDraw(9, mm), [CLOCK[0], CLOCK[1], CLOCK[2] + 0.06], 2.7, 2.7, { yaw: 0 });
      gulls(31, 26, -13, 4, 4, true);
      for (let k = 0; k < 6; k++) P({ i: 140 + k, o: MAN(k), key: `m${k % 3}`, at: Hb(24 + k * 1.6, 0, -6 - (k % 2) * 1.5), fo: stand(ex<Expr>(t, [0, "nervous"], [T_PAST + 0.05 * k, "shock"]), { headTilt: -0.1 }) });
      break;
    }
    case 18: {
      // spectacle: the broadside: muzzle flashes and smoke along all five ships, shells streak to the palace
      fleet(); glasgow(); poleAndFlag(); dhows();
      SHIPS.forEach((sh, i) => { for (let gi = 0; gi < 3; gi++) { const t0 = OPEN_FIRE + 0.25 * gi + 0.07 * i, m = SP(sh, t, -sh.L * 0.1 - 1.5, sh.deck + 1.2, sh.L * (0.3 - 0.3 * gi));
        burst(`bf${i}${gi}`, m, t0, 9, 0.3); for (let j = 0; j < 3; j++) puff(`bp${i}${gi}${j}`, [m[0] + 1.2 * j, m[1] + 1.0 + 0.5 * j, m[2] - 2.4 - 1.8 * j], t - t0 - 0.03 * j, 3.0, 6.0 + 1.5 * j);
        shellsAt(t0 + 0.05, m, Hb(-10 + 6 * gi + 2 * i, 6, -14), 0.6); } });
      fire(burnK(t), false);
      for (let k = 0; k < 6; k++) { const at = Hb(-10 + 4 * k, 5 + (k % 3) * 3, -12.5), t0 = OPEN_FIRE + 0.65 + 0.12 * k; burst(`pb${k}`, at, t0, 11, 0.45, k % 2 ? "#ffd060" : "#ff8a30"); for (let j = 0; j < 2; j++) puff(`pbs${k}${j}`, [at[0] + 1.5 * j, at[1] + 1, at[2] + 1], t - t0 - 0.1 - 0.1 * j, 3, 6 + 2 * j, true); }
      break;
    }
    case 19: {
      // the Glasgow fires back (one puff), then a shell hits her; she settles with her masts above water
      fleet(); glasgow(); poleAndFlag(); dhows(); fire(burnK(t), false);
      const gm = SP(GLASGOW, t, -GLASGOW.L * 0.16 - 0.9, GLASGOW.deck + 0.8, GLASGOW.L * 0.32);
      burst("gf", gm, GLAS_FIRE, 2.4); for (let j = 0; j < 3; j++) puff(`gp${j}`, [gm[0] + 0.6 * j, gm[1], gm[2] - 1.2 - 0.8 * j], t - GLAS_FIRE - 0.04 * j, 2.4, 2.2 + 0.4 * j);
      const hit = SP(GLASGOW, 0, -1, GLASGOW.deck + 1, 2);
      burst("gh", hit, GLAS_HIT, 7, 0.35, "#ffb040");
      if (t > GLAS_HIT && t < GLAS_HIT + 1.3) { const k = (t - GLAS_HIT) / 1.3; card(out, `gsp${Math.round(k * 20)}`, 600, 600, splash(k), [hit[0], WY + 0.2, hit[2] - 3.4], 7, 7); }
      for (let j = 0; j < 4; j++) puff(`gsm${j}`, [hit[0] + 2 * j - 3, WY + 2.5 + j, hit[2]], t - GLAS_HIT - 0.15 * j, 3.5, 5 + j, true);
      break;
    }
    case 20: {
      // low on the water: a British cutter rows up to the wreck; a sailor reaches down and pulls a Glasgow crewman out
      fleet(false); glasgow(); poleAndFlag(); dhows(); fire(burnK(t), true);
      const x = boatX(t), bz = 31.2, bob = 0.04 * Math.sin(t * 2.2);
      veh("cutter", "", Hb(x, WY + 0.05 + bob, bz), Math.PI / 2, { roll: 0.03 * Math.sin(t * 1.7) });
      const row = Math.sin(t * 4.2);
      for (let k = 0; k < 3; k++) { const ox = x - 1.6 + 1.2 * k;
        P({ i: 150 + k, o: SAILOR(k), key: `sl${k % 2}`, at: Hb(ox, WY + 0.32 + bob, bz), fo: sit(ex<Expr>(t, [0, "stern"], [T_PULL, "smile"]), { tilt: 0.12 * row }), grab: [Hb(ox + 0.25 * row, WY + 0.78 + bob, bz + 0.3), Hb(ox + 0.25 * row, WY + 0.78 + bob, bz - 0.3)] });
        for (const sd of [-1, 1]) card(out, "oar", 60, 600, oar, Hb(ox + 0.25 * row, WY + 0.3, bz + sd * 1.25), 0.12, 2.0, { rot: sd * (1.1 + 0.25 * row), yaw: Math.PI / 2 }); }
      const pull = clamp01((t - T_PULL) / 0.9);
      P({ i: 155, o: SAILOR(1), key: "sl1", at: Hb(x + 2.2, WY + 0.32 + bob, bz + 0.3), fo: stand(ex<Expr>(t, [0, "stern"], [T_PULL, "pained"], [T_WATER, "grin"]), { prop: "hold", tilt: -0.25 + 0.2 * pull }) });
      if (t > 44.5) P({ i: 156, o: MAN(1, false), key: "mw", at: Hb(x + 2.6, WY - 1.2 + 1.5 * pull + bob, bz - 0.9), fo: stand(ex<Expr>(t, [0, "shock"], [T_WATER, "relief"]), { wave: 0.9 }) });
      if (t > 44.5 && pull < 0.6) card(out, `ws${PH(t, 3, 4)}`, 600, 600, splash(0.2 + 0.1 * PH(t, 3, 4)), Hb(x + 2.6, WY + 0.2, bz - 0.7), 1.4, 1.0);
      card(out, "buoy", 220, 220, lifebuoy, Hb(x + 3.6, WY + 0.05, bz - 1.8), 0.7, 0.7, { flat: true });
      break;
    }
    case 21: {
      // wide: the palace burning; smoke columns rise into the morning sky
      fleet(false); glasgow(); poleAndFlag(); dhows(); fire(Math.max(0.8, burnK(t)), true);
      for (let k = 0; k < 3; k++) burst(`pb2${k}`, Hb(-6 + 6 * k, 8 + 2 * (k % 2), -13), 48.2 + 0.4 * k, 6, 0.4, "#ffb040");
      break;
    }
    case 22: {
      // low in the empty courtyard: dropped rifles, a toppled cannon, drifting smoke and embers; nobody left standing
      poleAndFlag(); fire(1, true);
      veh("cannon", "#3a3a3e", Hb(1.8, 0.35, -9.5), 0.6, { roll: 1.4 });
      veh("cannon", "#3a3a3e", Hb(3.0, 0, -4.6), -0.3);
      for (let k = 0; k < 6; k++) card(out, "rifleF", 600, 100, rifleFlat, Hb(-5 + 2 * k, 0.03, -4 - (k % 3) * 1.6), 1.4, 0.24, { flat: true, rot: k * 1.3 });
      for (let k = 0; k < 8; k++) { const age = ((t * 0.12 + k * 0.125) % 1); card(out, `ls${Math.round(age * 10)}`, 300, 300, darkSmoke, Hb(-8 + k * 2.2, 0.8 + 2.6 * age, -10.5 + 1.2 * Math.sin(k)), 1.8 + 1.6 * age, 1.8 + 1.6 * age, { soft: true }); }
      P({ i: 190, o: MAN(1, false), key: "mw1", at: Hb(-2.6, 0, -6.4), fo: sit("pained", { headTilt: -0.1 }) });
      P({ i: 191, o: MAN(2, false), key: "mw2", at: Hb(-1.8, 0, -6.6), fo: stand("sad", { prop: "hold", tilt: -0.14 }) });
      walker(192, MAN(0, false), "mw0", Hb(0.6 - 0.5 * (t - 50), 0, -8.2), -1, 0.2, "pained", 1.2, "stroll");
      for (let k = 0; k < 10; k++) { const a = (t * 0.6 + k * 0.1) % 1; card(out, "ember", 100, 100, (p) => p.ell(50, 50, 30, 30, "#ffb040", 0), Hb(-6 + k * 1.3, 0.4 + 4 * a, -6 + Math.sin(k * 2) * 2), 0.05, 0.05); }
      break;
    }
    case 23: {
      // the flagpole: a shell bursts at its foot, the pole and the red flag topple
      poleAndFlag(); fire(1, true); dhows();
      burst("pole", Hb(FLAGPOLE[0], 1.5, FLAGPOLE[2]), POLE_HIT, 6, 0.4, "#ffb040");
      for (let j = 0; j < 4; j++) puff(`pd${j}`, Hb(FLAGPOLE[0] - 1 + j, 0.8, FLAGPOLE[2] + 0.5), t - POLE_HIT - 0.05 * j, 3, 3 + j, true);
      break;
    }
    case 24: {
      // the Thrush's deck: the one British sailor hurt, an arm in a sling; a mate with the medical bag
      fleet(false); glasgow(); poleAndFlag(); dhows(); fire(1, true);
      const at = SP(THRUSH, 54, -1.8, THRUSH.deck, 2.0);
      P({ i: 36, o: SAILOR(1), key: "sl1", at, fo: stand(ex<Expr>(t, [0, "pained"], [T_HURT, "relief"]), { headTilt: -0.05 }), grab: [near(at, 1.0, 0.1, 0.12)] });
      card(out, "sling", 300, 300, sling, near(at, 0.98, -0.02, 0.12), 0.4, 0.4);
      P({ i: 37, o: SAILOR(0), key: "sl0", at: SP(THRUSH, 54, -1.0, THRUSH.deck, 3.0), fo: stand("smile", { prop: "hold" }) });
      card(out, "med", 240, 200, medBag, near(SP(THRUSH, 54, -1.0, THRUSH.deck, 3.0), 0.25, 0.25, 0.1), 0.36, 0.3);
      break;
    }
    case 25: {
      // macro: an officer's pocket watch: 9:02 ... 9:40; the smoking palace soft behind
      fleet(false); glasgow(); poleAndFlag(); dhows(); fire(1, true);
      const at = SP(THRUSH, 57, -2.4, THRUSH.deck, 4.0);
      P({ i: 38, o: OFFICER, key: "off", at, fo: stand(ex<Expr>(t, [0, "neutral"], [T_38, "proud"]), { headTilt: -0.08 }), grab: [near(at, 1.05, 0.12, 0.42)] });
      const mm = Math.round(lerp(2, 40, smooth((t - 55.95) / 1.05)));
      card(out, `watch${mm}`, 400, 520, watchDraw(9, mm), near(at, 1.13, 0.0, 0.42), 0.22, 0.29);
      break;
    }
    case 26: {
      // tracking: Khalid hurries along the waterfront east, glancing back; smoke behind
      glasgow(); poleAndFlag(); dhows(); fire(1, true);
      const x = fleeX(t);
      walker(1, KHALID, "kh", Hb(x, 0, -2.2), 1, 0, ex<Expr>(t, [0, "nervous"], [T_GERMAN, "shock"]), 2.3, "march");
      if (t > 58.8) card(out, "khml", 300, 220, motionL, Hb(x - 0.9, 1.1, -2.2), 0.5, 0.34, { soft: true });
      for (let k = 0; k < 3; k++) walker(160 + k, MAN(k, false), `mu${k}`, Hb(x - 2.2 - 1.6 * k, 0, -2.8 + (k % 2) * 0.8), 1, 0, "nervous", 2.2, "march");
      break;
    }
    case 27: {
      // golden: the German consulate gate opens; the guard waves Khalid through under the black-white-red flag
      fleet(false);
      const open = smooth((t - 61.0) / 0.8), u = clamp01((t - 61.2) / 1.6);
      for (const sd of [-1, 1]) card(out, `gate${sd}`, 300, 420, (p) => { p.poly([[10, 10], [290, 10], [290, 410], [10, 410]], "#4a3020", 7); for (let k = 0; k < 6; k++) p.stroke([[40 + k * 45, 30], [40 + k * 45, 390]], 10, "#2a1a10"); }, Hb(CONSUL_X + sd * (0.55 + 0.5 * open), 1.05, -4.2 + 0.4 * open * 0), 1.0 * (1 - 0.6 * open), 1.9, { yaw: 0 });
      walker(1, KHALID, "kh", Hb(CONSUL_X - 2.4 + 2.4 * u, 0, lerp(-0.6, -5.5, u)), 1, -1.2, ex<Expr>(t, [0, "nervous"], [T_SNEAK, "relief"]), 2.0, "march");
      P({ i: 6, o: GUARD, key: "gd", at: Hb(CONSUL_X + 1.6, 0, -3.4), fo: stand(ex<Expr>(t, [0, "stern"], [T_SNEAK, "neutral"]), { prop: t > 61.2 ? "point" : undefined }) });
      flagAt("german", Hb(CONSUL_X + 4.5, 9.0, -5.5), 2.4, "x", 0.9);
      break;
    }
    case 28: {
      // golden in the hall: Hamud on the throne; two British officers salute; courtiers bow
      P({ i: 3, o: HAMUD, key: "ham", at: Th(0, 0.62, 4.12), fo: sit(ex<Expr>(t, [0, "smile_closed"], [T_AFTER, "smile"]), { headTilt: 0.03 * Math.sin(t * 2) }) });
      for (let k = 0; k < 2; k++) P({ i: 170 + k, o: OFFICER, key: "off", at: Th(-0.92 + 1.84 * k, 0.0, 2.9), fo: stand("proud", { wave: 0.95, headTilt: 0.02 }) });
      for (let k = 0; k < 2; k++) P({ i: 175 + k, o: COURT(k), key: `c${k}`, at: Th(-3.2 + 6.4 * k, 0, 1.4), fo: stand("smile", { headTilt: -0.12, tilt: 0.1 }) });
      break;
    }
    case 29: {
      // finale: the clerk unrolls the bill for the shells in front of Khalid's men; a pile of spent shells on the desk
      const k = smooth((t - T_BILL + 0.4) / 1.4);
      P({ i: 7, o: CLERK, key: "clk", at: Of(0, 0, 1.0), fo: sit(ex<Expr>(t, [0, "smile_closed"], [T_BILL, "smile"]), { prop: "point", headTilt: 0.04 }) });
      for (let j = 0; j < 2; j++) P({ i: 180 + j, o: MAN(j, false), key: `mu${j}`, at: Of(j ? -0.72 : 0.95, 0, 1.5), fo: stand(ex<Expr>(t, [0, "nervous"], [T_SUPP, "stern"], [T_SHELLS - 0.2, "shock"]), { tilt: t > T_SHELLS ? -0.1 : 0 }) });
      card(out, `bill${Math.round(k * 20)}`, 600, 1200, billDraw(k), Of(0.05, 0.816, 0.2 - 0.32 * k), 0.42, 0.84, { flat: true, rot: Math.PI });
      veh("shells", "", Of(0.5, 0.81, -0.22), 0.3);
      if (t > T_SHELLS) card(out, `spk${PH(t, 3, 4)}`, 300, 300, sparkle(PH(t, 3, 4)), Of(0.5, 1.05, -0.22), 0.18, 0.18);
      flagAt("ensign", Of(-3.6, 2.75, 4.2), 0.9, "x", 0.6);
      break;
    }
  }
  void bodySide; void CARD_K; void lerp; void mix; void label; void TT; void fxStars; void fxPuff; void sparkle;
  return out;
};
export { FPS };
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
