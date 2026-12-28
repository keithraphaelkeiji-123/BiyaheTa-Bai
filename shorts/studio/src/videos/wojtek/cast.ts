// "Wojtek" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { fistCard, modern, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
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
import { drawBear, BearOpts, badgeDraw, payBook, shellDraw } from "./bear";
const {
  T_SOLDIER, T_BEAR, T_IRAN, T_POLISH, T_FREED, T_BOY, T_HOLDING, T_ORPHAN, T_TOOK, T_NAMED, T_WOJTEK, T_DRANK, T_MILK,
  T_WRESTLED, T_SLEPT, T_GREW, T_GREW2, T_UNIT, T_SHIPPING, T_BUT, T_NOANIM, T_SHIPS, T_HIM, T_PRIVATE, T_RANK, T_NUMBER, T_PAY,
  T_WATCHED, T_UNLOAD, T_JOINED, T_CARRY, T_CRATES, T_SWORE, T_NEVER, T_DROPPED, T_AFTER, T_BADGE, T_WAR, T_HOME, T_NEITHER, T_MEN,
  T_EDIN, T_OLD, T_VISIT, T_CALLED, T_DIED, T_CORPORAL, T_END,
  Ca, Po, Cs, Zo, Rm, Cc, PL, QY, carry2, trainX, walk5, carry18, gang, GUN, BOY, PIOTR7, OFFICER13, BEAR13, BEAR16, TRUCK, TAIL_Z,
  BADGE, BEAR21, BEARZ, POSTZ, SUNSET_HILL, MONAST, CASS, MOUNT, RIDGE, WALL_Z,
} = TT;
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067", "#a8744e", "#8a5a3a", "#6a4430"];
/** the soldier who carries the cub (our recurring hero): battledress, a beret, a big dark moustache */
const PIOTR: Outfit = { jacket: "#8a7c52", pants: "#7a6e48", boots: "#3a2a20", hat: "beret", cap: "#6a5432", moustache: "#2a1e18", buttons: "#c8a860", belt: "#6a5a3a", skin: SK[1] };
/** Iran 1942: the same man just out of the camps, in a worn grey-green tunic and a field cap */
const PIOTR42: Outfit = { ...PIOTR, jacket: "#76786a", pants: "#5e6052", hat: "cap", cap: "#5e6052", belt: null };
const SOLD = (v: number): Outfit => ({ jacket: ["#8a7c52", "#827652", "#92845a"][v % 3], pants: ["#7a6e48", "#6e6444"][v % 2], boots: "#3a2a20", hat: ["beret", "cap", "beret", "cap"][v % 4], cap: ["#6a5432", "#7a6e48", "#5a6040", "#6a5432"][v % 4], moustache: v % 3 === 1 ? "#3a2a22" : undefined, buttons: "#c8a860", belt: "#6a5a3a", skin: SK[(v * 2 + 1) % 5] });
const HELM = (v: number): Outfit => ({ ...SOLD(v), hat: v % 2 ? "cap" : "beret", cap: v % 2 ? "#5a6040" : "#6a5432" });
const WORN = (v: number): Outfit => ({ jacket: ["#76786a", "#6a6458", "#807a68", "#5e6456"][v % 4], pants: ["#5e6052", "#56524a"][v % 2], boots: "#3a2a20", hat: ["cap", "hair", "cap", "fedora"][v % 4], cap: "#5e6052", hair: "#3a2a22", beard: v % 2 ? "#4a3a2a" : undefined, moustache: v % 3 === 0 ? "#3a2a22" : undefined, skin: SK[(v + 1) % 4] });
const BOYO: Outfit = { jacket: "#c8a070", pants: "#6a5a4a", boots: "#5a3a2a", hat: "hair", hair: "#1e1612", build: "kid", skin: SK[3] };
const LOCAL = (v: number): Outfit => ({ jacket: ["#e8e0cc", "#5a4a3a", "#8a6a4a"][v % 3], pants: "#4a4038", boots: "#3a2a20", hat: v % 2 ? "kofia" : "hair", cap: "#3a3a3a", hair: "#1e1612", moustache: "#1e1612", skin: SK[3 + (v % 2)] });
const BRIT: Outfit = { jacket: "#8a7a52", pants: "#7a6c48", boots: "#3a2a20", hat: "cap", cap: "#a8282a", moustache: "#6a4a2a", buttons: "#e8c040", belt: "#8a6a3a", build: "stout", skin: SK[0] };
const CLERK: Outfit = { jacket: "#8a7c52", pants: "#7a6e48", boots: "#3a2a20", hat: "cap", cap: "#6a5432", buttons: "#e8c040", belt: "#6a5a3a", skin: SK[2] };
const VET = (v: number): Outfit => ({ jacket: ["#3a3e4a", "#4a3e36", "#2e3440"][v % 3], pants: "#2a2a30", boots: "#1e1a1a", hat: v % 2 ? "beret" : "fedora", cap: "#3a3430", hair: "#d8d4cc", moustache: "#d8d4cc", buttons: "#c8c8c8", skin: SK[v % 3] });
const CITZ = (v: number): Outfit => v % 2 ? { jacket: "#6a3a4a", pants: "#2a2a30", boots: "#1e1a1a", hat: "ladyhat", dress: "#5a4a6a", cap: "#3a3a4a", hair: "#5a3a22", skin: SK[0] } : { jacket: "#4a5a4a", pants: "#2a2a30", boots: "#1e1a1a", hat: "fedora", skin: SK[1] };

// ---- effect drawings ----
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
/** a soft smoke / steam cloud (400 x 300): a few blobs, alpha a */
const smokeDraw = puffDraw;
/** a muzzle flash / shell burst: bright star and fireball (500 x 500), k 0..1 */
const blastDraw = (k: number) => (p: Pen) => {
  const g = p.g, r = 60 + 180 * Math.min(1, k * 2.5);
  const gr = g.createRadialGradient(250, 250, 10, 250, 250, r); gr.addColorStop(0, `rgba(255,250,220,${(1 - k).toFixed(3)})`); gr.addColorStop(0.4, `rgba(255,190,90,${(0.95 * (1 - k)).toFixed(3)})`); gr.addColorStop(1, "rgba(255,110,40,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(250, 250, r, 0, 7); g.fill();
  if (k > 0.05 && k < 0.5) fxBurst(p, k * 2, "#fff0b0", 9, 40, 240);
};
const flameDraw = (ph: number) => (p: Pen) => {
  const w = Math.sin(ph * 6.28);
  p.poly([[60, 290], [40 + 6 * w, 180], [90, 60 - 14 * w], [120, 150], [150, 20 + 10 * w], [180, 140], [220, 80 + 8 * w], [250, 200], [240, 290]], "#f08a2a", 8);
  p.poly([[100, 290], [96, 200], [130, 130 + 8 * w], [160, 190], [190, 140 - 6 * w], [200, 290]], "#ffd060", 0);
};
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,170,80,0.55)"); gr.addColorStop(1, "rgba(255,120,40,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const snowDraw = (ph: number) => (p: Pen) => { const g = p.g; g.fillStyle = "rgba(250,252,255,0.95)"; for (let i = 0; i < 6; i++) { const x = 20 + i * 32 + 10 * Math.sin(ph * 6.28 + i), y = (i * 151 + ph * 600) % 600; g.beginPath(); g.arc(x, y, 6 + (i % 2) * 3, 0, 7); g.fill(); } };
const zzz = (p: Pen) => { for (const [x, y, s] of [[60, 220, 50], [140, 140, 70], [240, 50, 90]] as const) { p.stroke([[x, y], [x + s, y], [x, y + s], [x + s, y + s]], 18, "#ffffff"); p.stroke([[x, y], [x + s, y], [x, y + s], [x + s, y + s]], 8, "#3a4a7a"); } };
const crateCard = (p: Pen) => {
  p.poly([[8, 8], [292, 8], [292, 172], [8, 172]], "#77723f", 10);
  for (let i = 1; i < 3; i++) p.stroke([[16, i * 55 + 8], [284, i * 55 + 8]], 5, "#4e4a28");
  const g = p.g; g.fillStyle = "#ece4b4"; g.font = "bold 44px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("25 PR", 150, 92);
};
const bottleDraw = (p: Pen) => { p.poly([[70, 60], [130, 60], [136, 290], [64, 290]], "rgba(225,240,240,0.9)", 8); p.poly([[74, 150], [126, 150], [130, 286], [70, 286]], "#f8f6ee", 0); p.poly([[86, 6], [114, 6], [118, 62], [82, 62]], "rgba(225,240,240,0.9)", 7); };
const pawDraw = (p: Pen) => { p.ell(150, 150, 120, 100, "#74492a", 12); for (const [x, y] of [[80, 70], [130, 50], [180, 50], [225, 75]] as const) p.ell(x, y, 26, 22, "#4a3226", 0); p.ell(150, 160, 60, 46, "#4a3226", 0); };
const beretDraw = (p: Pen) => {
  // a Polish army beret seen from the front, tipped to one side: olive crown, dark leather band, silver eagle, snow on top
  p.poly([[34, 150], [60, 82], [130, 46], [220, 44], [278, 78], [286, 136], [262, 160], [60, 166]], "#4a5428", 9);
  p.poly([[70, 92], [140, 62], [214, 60], [262, 86]], "#5c6834", 0);
  p.poly([[40, 146], [262, 152], [258, 182], [44, 178]], "#3a2c1e", 8);
  p.ell(112, 128, 22, 26, "#dfe3e6", 6); p.ell(112, 124, 8, 10, "#9aa2aa", 0);
  p.poly([[96, 52], [150, 30], [214, 36], [240, 58], [150, 54]], "#f6f8fb", 5);
};
const stampInk = (p: Pen) => { p.g.save(); p.g.strokeStyle = "#c8282a"; p.g.lineWidth = 16; p.g.strokeRect(20, 20, 360, 140); p.g.restore(); label(p, "ENLISTED", 200, 92, 66, "#c8282a", "sans-serif", 330); };
const formDraw = (p: Pen) => { p.poly([[6, 6], [394, 4], [396, 520], [4, 516]], "#f4eedc", 6); rules(p, 40, 360, 80, 10, 40); };
const rules = (p: Pen, x0: number, x1: number, y0: number, n: number, gap: number, c = "#9a9080") => { for (let i = 0; i < n; i++) p.stroke([[x0, y0 + i * gap], [x1 - (i % 3) * 30, y0 + i * gap]], 4, c); };
const gull = (ph: number) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 12, "#f8f8f4"); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 4, "#3a3a44"); };
const crow = (ph: number) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 70], [130, 60], [180, 60 - w]], 12, "#2a2630"); };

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
  /** the bear: a card sized by distance like the people */
  const bear = (i: number, key: string, at: V3, o: BearOpts, sc = 1, withBlob = true) => {
    // on the supply road he stands on its surface (top 0.06), not in it: his feet were cut flat
    const x = at[0], z = at[2], y = s.set === "cass" && Math.abs(x - CASS[0]) < 3.2 ? Math.max(at[1], 0.075) : at[1];
    if (Math.hypot(cam.pos.x - x, cam.pos.z - z) < 1.0) return;
    const d = cam.pos.distanceTo(tmp.set(x, y + 1.2 * sc, z)) / sc, [w, h2, k] = tier(d);
    const oo: BearOpts = { blink: o.face === "sleep" ? 1 : lidAt(t, i), ...o };
    out.places.push({ key: `bear|${key}|${fkey(oo)}`, x, y, z, scale: sc, size: [w, h2, k], draw: drawBear(oo) });
    if (withBlob) blob(out, x, y, z, sc * (o.pose === "sleep" ? 1.8 : 1.4));
  };
  const flyers = (cx: number, cy: number, cz: number, n = 3, r = 9, kind: "gull" | "crow" = "gull", sc = 0.9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `${kind}${ph}`, 200, 120, kind === "gull" ? gull(ph) : crow(ph), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sc, sc * 0.6); } };
  /** a smoke / steam trail: n puffs rising from (x, y, z), drifting along (dx, dz), each living `life` seconds */
  const smoke = (key: string, at: V3, n: number, life: number, size: number, rise: number, dx: number, dz: number, c = "200,196,190", a0 = 0.8, t0 = -99) => {
    for (let k = 0; k < n; k++) { const u = ((t - t0) / life + k / n) % 1; if (t < t0 || u < 0) continue; const seed = (k % 5) + 1, a = q(a0 * (1 - u) * Math.min(1, u * 6), 10);
      card(out, `sm${key}${seed}${a}`, 400, 300, smokeDraw(seed, a, c), [at[0] + dx * u, at[1] + rise * u, at[2] + dz * u], size * (0.5 + u), size * 0.75 * (0.5 + u), { soft: true }); }
  };
  /** a one-off blast at t0 (fireball + a rising smoke cloud) */
  const blast = (key: string, at: V3, t0: number, size: number, smokeLife = 3) => {
    const k = (t - t0) / 0.5;
    if (k >= 0 && k < 1) card(out, `bl${q(k, 10)}`, 500, 500, blastDraw(q(k, 10)), at, size, size, { soft: true });
    if (t >= t0) { const u = Math.min(1, (t - t0) / smokeLife); for (let j = 0; j < 3; j++) { const a = q(0.85 * (1 - u * 0.7), 10); card(out, `sm${key}${j}${a}`, 400, 300, smokeDraw(j + 2, a, "120,112,104"), [at[0] + (j - 1) * size * 0.3, at[1] + size * (0.1 + 0.8 * u) + j * size * 0.12, at[2]], size * (0.7 + 0.8 * u), size * 0.6 * (0.7 + 0.8 * u), { soft: true }); } }
  };
  const puff = (at: V3, t0: number, sz = 0.7) => { const k = (t - t0) / 0.6; if (k >= 0 && k < 1) card(out, `puff${q(k, 10)}`, 300, 300, (p) => fxPuff(p, q(k, 10)), at, sz, sz, { soft: true }); };
  const snow = (k: number) => {
    const fwd = new THREE.Vector3(-cam.right.z, 0, cam.right.x), n = Math.round(46 * k);
    for (let i = 0; i < n; i++) { const d = 2.5 + 10 * hh(i, 41), sx = (hh(i, 42) - 0.5) * d * 1.2, ph = PH(t * 0.25 + hh(i, 43), 1, 8);
      card(out, `snow${ph}`, 200, 600, snowDraw(ph), [cam.pos.x + fwd.x * d + cam.right.x * sx, cam.pos.y - 1.5 + 3 * hh(i, 44), cam.pos.z + fwd.z * d + cam.right.z * sx], 0.4 + 0.04 * d, 1.2 + 0.12 * d, { soft: true }); }
  };
  const flat = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, h2: number, rot = 0) => card(out, key, cw, ch, draw, at, w, h2, { flat: true, rot });
  /** the mountain's smoke columns and distant shell bursts (Monte Cassino shots) */
  const front = () => {
    const mx = CASS[0] + MOUNT.x;
    for (const [dx, dz, y0] of [[-120, -260, 160], [90, -300, 120], [-40, -60, 330]] as const) smoke(`col${dx}`, [mx + dx, y0, CASS[2] + MOUNT.z + dz], 4, 9, 70, 120, 30, 0, "150,144,138", 0.7);
    for (const [dx, dz, y0, t0] of [[-60, -280, 150, 1.3], [70, -320, 110, 2.7], [-150, -200, 200, 40.2], [40, -340, 90, 45.6], [-90, -250, 170, 47.9]] as const) blast(`mt${t0}`, [mx + dx, y0, CASS[2] + MOUNT.z + dz], t0, 50, 4);
  };
  if (s.snow) snow(s.snow);

  switch (id) {
    case 1: {
      // hook: dawn at Monte Cassino; the 25-pounder fires twice, its crew bracing; bursts on the mountain
      front();
      const muzzle = TT.add(GUN, 0, 1.38, 2.9);
      blast("g1", muzzle, 0.12, 3.2, 2.5); blast("g2", muzzle, T_SOLDIER, 3.2, 2.5);
      const recoil = (t0: number) => (t > t0 && t < t0 + 0.4 ? 0.08 * Math.sin(((t - t0) / 0.4) * Math.PI) : 0);
      void recoil;
      P({ i: 60, o: HELM(0), key: "h0", at: Cs(-5.6, 0, 33.4), fo: stand(ex<Expr>(t, [0, "stern"], [0.1, "shock"], [0.9, "stern"], [T_SOLDIER, "shock"], [2.6, "stern"]), { prop: "hug", headTilt: -0.05 }) });
      P({ i: 61, o: HELM(1), key: "h1", at: Cs(-8.6, 0, 33.0), fo: stand(ex<Expr>(t, [0, "stern"], [0.4, "grin"]), { prop: "point", headTilt: -0.08 }) });
      P({ i: 62, o: HELM(2), key: "h2", at: Cs(-6.4, 0, 31.4), fo: stand("stern", { prop: "sack", headTilt: 0.04 * Math.sin(t * 3) }) });
      card(out, "crH", 300, 180, crateCard, Cs(-5.6, 0.86, 33.18), 0.6, 0.36);
      flyers(Cs(10, 0, 0)[0], 26, 70, 4, 12, "crow", 1.2);
      break;
    }
    case 2: {
      // behind the carrier: a big dark shape with a crate, walking up the road toward the guns; men by the road turn
      front();
      const p0 = carry2(t), bob = 10 * Math.abs(Math.sin(t * 5.2));
      bear(1, "w", p0, { pose: "backCarry", bob: q(bob, 2) });
      P({ i: 63, o: SOLD(1), key: "s1", at: Cs(2.6, 0, 14.2), fo: stand(ex<Expr>(t, [0, "neutral"], [4.6, "grin"]), { prop: "hug", headTilt: 0.06 }) });
      card(out, "crS", 300, 180, crateCard, Cs(2.6, 1.08, 14.42), 0.6, 0.36);
      P({ i: 64, o: HELM(3), key: "h3", at: Cs(-2.6, 0, 18.0), fo: stand(ex<Expr>(t, [0, "stern"], [5.0, "grin"]), { wave: 0.6 }) });
      blast("g3", TT.add(GUN, 0, 1.38, 2.9), 4.6, 3.2, 2.5);
      break;
    }
    case 3: {
      // "He was a bear": his grin over the crate; the soldier beside him does a double take
      const p0 = carry2(t), bob = 10 * Math.abs(Math.sin(t * 5.2));
      bear(1, "w", p0, { pose: "carry", face: ex<string>(t, [0, "calm"], [T_BEAR, "grin"]) as BearOpts["face"], bob: q(bob, 2), tilt: t > T_BEAR ? 0.08 : 0 });
      P({ i: 63, o: SOLD(1), key: "s1", at: TT.add(p0, -0.65, 0, -1.8), fo: stand(ex<Expr>(t, [0, "neutral"], [T_BEAR + 0.1, "shock"]), { prop: "hug", headTilt: t > T_BEAR + 0.1 ? -0.12 : 0 }) });
      card(out, "crS", 300, 180, crateCard, TT.add(p0, -0.65, 1.08, -1.58), 0.6, 0.36);
      break;
    }
    case 4: {
      // Iran, 1942: the train steams into the desert halt; a boy waits on the platform, two locals by the station
      const x = trainX(t);
      veh("loco", "", Ca(x, 0.25, 0), 0);
      for (let k = 0; k < 4; k++) veh(k < 2 ? "carriage" : "wagon", ["#5a3a2a", "#4a5a3a", "#6a4a32", "#5a4a3a"][k], Ca(x - 10.6 - 13.6 * k, 0.25, 0), 0);
      smoke("loco", Ca(x + 4.9, 4.7, 0), 7, 2.2, 2.6, 5, -6, 1.5, "240,238,232", 0.9);
      P({ i: 70, o: BOYO, key: "boy", at: BOY, fo: stand("neutral", { gl: [-0.17, 0.7], gr: [0.17, 0.66], headTilt: 0.05 * Math.sin(t * 2) }) });
      bear(2, "cub", TT.add(BOY, 0, 0.6, 0.2), { pose: "sit", face: "calm", cub: true }, 0.3, false);
      P({ i: 71, o: LOCAL(0), key: "l0", at: Ca(1.5, PL, -8.6), fo: stand("neutral", { prop: "cane" }) });
      P({ i: 72, o: LOCAL(1), key: "l1", at: Ca(3.0, PL, -8.3), fo: stand("smile", { prop: "basket" }) });
      flyers(Ca(0, 0, 0)[0] - 10, 22, -20, 3, 14, "crow", 1.0);
      break;
    }
    case 5: {
      // the freed men step down and walk along the platform: thin, worn, squinting in the sun
      veh("loco", "", Ca(20, 0.25, 0), 0);
      for (let k = 0; k < 4; k++) veh(k < 2 ? "carriage" : "wagon", ["#5a3a2a", "#4a5a3a", "#6a4a32", "#5a4a3a"][k], Ca(20 - 10.6 - 13.6 * k, 0.25, 0), 0);
      smoke("loco2", Ca(24.9, 4.7, 0), 4, 3, 2.0, 4, -2, 1, "240,238,232", 0.6);
      walker(1, PIOTR42, "p42", walk5(t, 0), -1, 0, ex<Expr>(t, [0, "tired"], [T_FREED, "sad"], [12.6, "tired"]), 1.3);
      for (let k = 1; k < 5; k++) walker(80 + k, WORN(k), `wn${k}`, walk5(t, k), -1, 0, k % 2 ? "tired" : "sad", 1.2 + 0.08 * k);
      P({ i: 86, o: WORN(5), key: "wn5", at: Ca(-1.2, PL, -2.9), fo: stand("tired", { prop: "bag", headTilt: 0.1 }) });
      break;
    }
    case 6: {
      // the boy holds the orphaned cub; the soldier comes over; push in on the cub as it peeks up
      P({ i: 70, o: BOYO, key: "boy", at: BOY, fo: stand(ex<Expr>(t, [0, "neutral"], [T_HOLDING, "smile"]), { gl: [-0.17, 0.7], gr: [0.17, 0.66], headTilt: 0.05 * Math.sin(t * 2) }) });
      bear(2, "cub", TT.add(BOY, 0, 0.6, 0.2), { pose: "sit", face: ex<string>(t, [0, "sad"], [T_ORPHAN, "curious"]) as BearOpts["face"], cub: true, look: t > T_ORPHAN ? 0.6 : 0, tilt: t > T_ORPHAN ? 0.12 : 0 }, 0.3, false);
      walker(1, PIOTR42, "p42", Ca(lerp(-2.8, -4.4, smooth((t - 13.3) / 1.4)), PL, -5.6), -1, 0, ex<Expr>(t, [0, "tired"], [T_BOY + 0.6, "soft"]), 1.1);
      P({ i: 81, o: WORN(1), key: "wn1", at: Ca(-8.4, PL, -7.2), fo: stand("tired", { prop: "bag" }) });
      break;
    }
    case 7: {
      // the soldier holds the cub up; the boy grins; men gather; "Wojtek"
      const up = smooth((t - (T_NAMED - 0.2)) / 0.4);
      P({ i: 1, o: PIOTR42, key: "p42", at: PIOTR7, fo: stand(ex<Expr>(t, [0, "smile"], [T_NAMED, "laugh"]), { gl: [-0.17, 0.68 + 0.25 * up], gr: [0.17, 0.64 + 0.25 * up], headTilt: -0.06 * up }) });
      bear(2, "cub", TT.add(PIOTR7, 0, 0.55 + 0.25 * up, 0.15), { pose: "sit", face: ex<string>(t, [0, "curious"], [T_WOJTEK, "smile"]) as BearOpts["face"], cub: true, tilt: 0.06 * Math.sin(t * 3) }, 0.3, false);
      P({ i: 70, o: BOYO, key: "boy", at: Ca(-6.6, PL, -4.6), fo: stand(ex<Expr>(t, [0, "smile"], [T_TOOK, "grin"]), { prop: "coinUp" }) });
      P({ i: 81, o: WORN(1), key: "wn1", at: Ca(-6.4, PL, -7.4), fo: stand(ex<Expr>(t, [0, "tired"], [T_NAMED, "grin"]), { prop: "bag" }) });
      P({ i: 82, o: WORN(2), key: "wn2", at: Ca(-4.0, PL, -7.6), fo: stand(ex<Expr>(t, [0, "neutral"], [T_WOJTEK, "laugh"]), {}) });
      break;
    }
    case 8: {
      // the tent: the cub on the blanket drinking condensed milk from an old bottle; the soldier kneels beside him
      bear(2, "cub", Rm(0, 0, 0.02, 0), { pose: "sitBottle", face: ex<string>(t, [0, "calm"], [T_MILK, "sleep"]) as BearOpts["face"], cub: true, tilt: 0.04 * Math.sin(t * 6) }, 0.42);
      P({ i: 1, o: PIOTR, key: "p", at: Rm(0, -0.25, 0, -1.4), fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile"], [T_MILK, "laugh"]), headTilt: 0.1 } });
      for (const [x, z] of [[0.55, 0.3], [0.7, 0.1]] as const) card(out, "tin", 160, 200, (p) => { p.poly([[20, 20], [140, 20], [140, 180], [20, 180]], "#e8e0cc", 6); p.poly([[20, 70], [140, 70], [140, 130], [20, 130]], "#3a6aa8", 0); }, Rm(0, x, 0.08, z), 0.1, 0.13);
      break;
    }
    case 9: {
      // wrestling in the dust, the men cheering in a ring
      const sw = Math.sin(t * 9);
      bear(1, "w", Cc(-0.22, 0, 0.3), { pose: "wrestle", face: "open", bob: q(8 * sw, 2), tilt: 0.1 * sw }, 0.72);
      P({ i: 1, o: { ...PIOTR, hat: "hair", hair: "#2a1e18" }, key: "pw", at: Cc(0.3, 0, -0.2), fo: stand("laugh", { gl: [-0.5, 1.02 + 0.05 * sw], gr: [-0.36, 0.74 - 0.05 * sw], tilt: -0.1 * sw, headTilt: 0.12 }), roll: 0.08 * sw });
      for (const [k, x, z] of [[0, -1.8, -1.6], [1, 1.6, -1.8], [2, -2.3, 0.9]] as const) P({ i: 90 + k, o: SOLD(k + 2), key: `sc${k}`, at: Cc(x, 0, z), fo: stand(k === 1 ? "grin" : "laugh", { wave: 0.5 + 0.5 * Math.sin(t * 8 + k) }) });
      for (let k = 0; k < 4; k++) puff(Cc(-0.5 + 0.6 * (k % 2), 0.25, 0.3 - 0.4 * k), T_WRESTLED - 0.2 + k * 0.22, 0.8);
      break;
    }
    case 10: {
      // asleep in the tent: the soldier on his camp bed, the young bear curled on the floor beside it
      bear(1, "w", Rm(0, 0.45, 0, -1.2), { pose: "sleep", face: "sleep" }, 0.75);
      P({ i: 1, o: { ...PIOTR, hat: "hair", hair: "#2a1e18" }, key: "ps", at: Rm(0, 1.3, 0, -2.0), fo: { mode: "sit", expr: "sleep", blink: 1, headTilt: 0.3 + 0.03 * Math.sin(t * 1.5) } });
      card(out, "zzz", 300, 300, zzz, Rm(0, 0.2, 0.8 + 0.05 * Math.sin(t * 3), -1.1), 0.28, 0.28);
      break;
    }
    case 11: {
      // "and grew. And grew.": the soldier keeps his hand on the bear's head; the bear pops taller on each "grew"
      const pop = (t0: number) => { const u = (t - t0) / 0.25; return u < 0 ? 0 : u > 1 ? 1 + 0.06 * Math.exp(-(t - t0 - 0.25) * 8) * Math.cos((t - t0) * 30) : 1.08 * smooth(u); };
      const sc = 0.62 + 0.2 * pop(T_GREW - 0.05) + 0.2 * pop(T_GREW2 - 0.05);
      bear(1, "w", Cc(-0.2, 0, 0), { pose: "stand", face: ex<string>(t, [0, "smile"], [T_GREW2, "grin"]) as BearOpts["face"], tilt: 0.04 * Math.sin(t * 2) }, sc);
      P({ i: 1, o: PIOTR, key: "p", at: Cc(0.85, 0, 0.3), fo: stand(ex<Expr>(t, [0, "smile"], [T_GREW, "nervous"], [T_GREW2, "shock"]), { wave: lerp(0.2, 1.0, smooth((t - T_GREW) / 1.0)), headTilt: -0.12 }) });
      break;
    }
    case 12: {
      // 1944: the troopship; men with kit bags climb the gangway, the bear waits with his soldier at the foot
      for (let k = 0; k < 6; k++) { const u = ((t - T_UNIT) * 0.09 + k / 6) % 1; walker(100 + k, SOLD(k), `s${k % 4}`, gang(u), 1, 0, k % 2 ? "neutral" : "smile", 1.4, "stroll", { prop: "sack" }); }
      for (let k = 0; k < 4; k++) walker(110 + k, SOLD(k + 1), `s${(k + 1) % 4}`, Po(lerp(-19, -14.4, ((t - T_SHIPPING) * 0.25 + k * 0.25) % 1), QY, 1.3), 1, 0, "neutral", 1.4, "stroll", { prop: "sack" });
      bear(1, "w", BEAR13, { pose: "stand", face: "curious", look: 0.5 });
      P({ i: 1, o: PIOTR, key: "p", at: Po(-14.0, QY, 0.0), fo: stand("smile", { prop: "bag" }) });
      flyers(Po(0, 0, 0)[0] - 10, 22, 6, 4, 16);
      smoke("funnel", Po(2, 25, 11.9), 4, 5, 6, 10, -8, 3, "160,156,150", 0.6);
      break;
    }
    case 13: {
      // the gangway foot: the officer's palm goes up: NO ANIMALS; the bear's face falls
      P({ i: 120, o: BRIT, key: "brit", at: OFFICER13, fo: stand(ex<Expr>(t, [0, "neutral"], [T_NOANIM - 0.1, "stern"]), { wave: t > T_RULES0() ? 1 : undefined, prop: t > T_RULES0() ? undefined : "paper", headTilt: -0.05 }) });
      bear(1, "w", BEAR13, { pose: "stand", face: ex<string>(t, [0, "smile"], [T_NOANIM, "sad"]) as BearOpts["face"], tilt: t > T_NOANIM ? -0.1 : 0 });
      P({ i: 1, o: PIOTR, key: "p", at: Po(-13.9, QY, 0.6), fo: stand(ex<Expr>(t, [0, "smile"], [T_SHIPS, "nervous"]), { prop: "bag" }) });
      break;
    }
    case 14: {
      // the office tent: the officer writes, then the stamp comes down on "him"; the bear sits up straight
      const down = t > T_HIM - 0.08;
      P({ i: 121, o: CLERK, key: "clerk", at: Rm(1, -0.3, 0, -1.65), fo: { mode: "sit", expr: ex<Expr>(t, [0, "neutral"], [T_HIM, "grin"]), prop: down ? "gavelDown" : "gavelUp", headTilt: 0.06 } });
      bear(1, "w", Rm(1, -0.2, 0, 0.75), { pose: "sit", face: ex<string>(t, [0, "curious"], [T_HIM + 0.1, "grin"]) as BearOpts["face"], look: -0.4 }, 0.95);
      P({ i: 1, o: PIOTR, key: "p", at: Rm(1, -1.0, 0, 1.0), fo: stand(ex<Expr>(t, [0, "smile"], [T_HIM, "proud"]), { prop: "cane" }) });
      flat("form", 400, 520, formDraw, Rm(1, -0.1, 0.835, -0.45), 0.38, 0.5, 0.1);
      if (down) flat("stampI", 400, 180, stampInk, Rm(1, -0.08, 0.845, -0.38), 0.3, 0.135, 0.1);
      puff(Rm(1, 0.0, 0.95, -0.4), T_HIM - 0.05, 0.4);
      break;
    }
    case 15: {
      // the pay book: the entries fill in, then his paw comes down on it
      // the clerk's pen writes each line as it is said
      const TS = [TT.T_PRIVATE - 0.1, T_RANK - 0.1, T_NUMBER - 0.1], us = TS.map((a) => clamp01((t - a) / 0.55)), li = us[2] > 0 ? 2 : us[1] > 0 ? 1 : 0, n = q(us[0] + us[1] + us[2], 24), pen = smooth((t - TS[0] + 0.5) / 0.4) * (1 - smooth((t - T_PAY + 1.0) / 0.4));
      if (pen > 0) { const nx = us[li] < 1 ? us[li] : 1, go = us[li] >= 1 && li < 2 ? smooth((t - TS[li] - 0.55) / Math.max(0.12, TS[li + 1] - TS[li] - 0.6)) : 0, tx = 0.05 + ((600 + 235 * nx * (1 - go)) / 900 - 0.5) * 0.48 + 0.5 * (1 - pen), tz = -0.05 + ((130 + 130 * (li + go) + 14 * Math.sin(t * 40) * (us[li] < 1 ? 1 : 0)) / 600 - 0.5) * 0.32 + 0.4 * (1 - pen);
        flat("pen", 300, 360, (p) => { p.poly([[20, 20], [52, 36], [196, 210], [172, 232], [34, 56]], "#c8323a", 9); p.poly([[14, 12], [54, 36], [34, 58]], "#e8c040", 8); p.poly([[300, 200], [300, 360], [210, 360], [140, 250]], "#6a7a3a", 11); p.g.save(); p.g.translate(66, 92); p.g.scale(1.25, 1.25); fistCard(1)(p); p.g.restore(); }, Rm(1, tx + 0.1, 0.9, tz + 0.122), 0.22, 0.264); }
      flat(`pay${n}_`, 900, 600, payBook(n), Rm(1, 0.05, 0.835, -0.05), 0.48, 0.32, 0.04);
      const k = smooth((t - (T_PAY - 0.5)) / 0.5);
      if (t > T_PAY - 0.6) flat("paw", 300, 300, pawDraw, Rm(1, 0.2, 0.95 - 0.09 * k, lerp(0.42, 0.1, k)), 0.2, 0.2, Math.PI);
      break;
    }
    case 16: {
      // the supply point: a chain of men unloading crates from the truck; the bear sits by the road and watches
      front();
      const pass = (t * 0.8) % 1;
      P({ i: 130, o: SOLD(0), key: "s0", at: Cs(1.6, 1.0, 4.2), fo: stand("stern", { prop: "hug" }) });
      P({ i: 131, o: SOLD(1), key: "s1", at: Cs(1.3, 0, 6.5), fo: stand("neutral", { prop: "hug", tilt: 0.05 * Math.sin(t * 5) }) });
      card(out, "crS", 300, 180, crateCard, Cs(lerp(1.6, 1.3, pass), lerp(2.08, 1.08, pass), lerp(4.42, 6.72, pass)), 0.6, 0.36);
      bear(1, "w", BEAR16, { pose: "sit", face: ex<string>(t, [0, "calm"], [T_WATCHED, "curious"]) as BearOpts["face"], look: 0.8, tilt: t > T_UNLOAD ? 0.14 : 0.03 * Math.sin(t * 2) });
      break;
    }
    case 17: {
      // he joins in: walks to the tail, paws up, takes a crate; the men gape
      front();
      const go = smooth((t - 41.1) / 1.0), at: V3 = [lerp(BEAR16[0], Cs(0.2, 0, 0)[0], go), 0, lerp(BEAR16[2], Cs(0, 0, 6.3)[2], go)];
      const pose = t < T_JOINED - 0.3 ? "stand" : t < T_JOINED + 0.35 ? "reach" : "carry";
      bear(1, "w", at, { pose, face: ex<string>(t, [0, "curious"], [T_JOINED, "grin"]) as BearOpts["face"], bob: q(go < 1 && go > 0 ? 10 * Math.abs(Math.sin(t * 5)) : 0, 2) });
      P({ i: 130, o: SOLD(0), key: "s0", at: Cs(1.6, 1.0, 4.2), fo: stand(ex<Expr>(t, [0, "stern"], [T_JOINED, "shock"]), { prop: "hug" }) });
      if (t < T_JOINED) card(out, "crS", 300, 180, crateCard, Cs(1.6, 2.08, 4.42), 0.6, 0.36);
      P({ i: 132, o: SOLD(2), key: "s2", at: Cs(3.0, 0, 7.4), fo: stand(ex<Expr>(t, [0, "neutral"], [T_JOINED + 0.2, "shock"]), { prop: t > T_JOINED + 0.2 ? "point" : "hug" }) });
      if (t < T_JOINED + 0.2) card(out, "crS", 300, 180, crateCard, Cs(3.0, 1.08, 7.62), 0.6, 0.36);
      break;
    }
    case 18: {
      // tracking with him as he carries; a shell bursts on the ridge behind on "crates"
      const p0 = carry18(t), bob = 10 * Math.abs(Math.sin(t * 5.2));
      bear(1, "w", p0, { pose: "carry", face: "grin", bob: q(bob, 2) });
      walker(133, SOLD(3), "s3", Cs(-1.4, 0, lerp(5.2, 9.6, clamp01((t - 44.0) / 2.5))), 0, 1, "stern", 1.6, "stroll", { prop: "hug" });
      blast("ridge", [CASS[0] - 118, 9, CASS[2] + 12], T_CRATES, 34, 3.5);
      blast("ridge2", [CASS[0] - 165, 14, CASS[2] - 20], 45.5, 18, 3);
      front();
      break;
    }
    case 19: {
      // the men swear he never dropped one; behind them he sets his crate down on the stack, gently
      const down = smooth((t - (T_DROPPED - 0.3)) / 0.6);
      bear(1, "w", Cs(-3.6, 0, 25.6), { pose: down > 0.98 ? "stand" : "carry", face: "smile", bob: q(40 * down, 2) });
      if (down > 0.98) card(out, "crS", 300, 180, crateCard, Cs(-3.6, 1.02, 26.6), 0.6, 0.36);
      P({ i: 140, o: SOLD(1), key: "s1", at: Cs(-0.35, 0, 24.3), fo: stand(ex<Expr>(t, [0, "grin"], [T_SWORE, "proud"]), { wave: t > T_SWORE - 0.1 ? 1 : undefined, headTilt: -0.06 }) });
      P({ i: 141, o: HELM(2), key: "h2", at: Cs(-1.75, 0, 24.9), fo: stand(ex<Expr>(t, [0, "smile"], [T_NEVER, "laugh"]), { prop: "point" }) });
      front();
      break;
    }
    case 20: {
      // the badge: a soldier paints it on the truck door; the bear stands by, proud
      const k = clamp01((t - (T_AFTER - 0.1)) / 1.9);
      card(out, `badge${q(k, 30)}`, 600, 600, badgeDraw(q(k, 30)), BADGE, 0.5, 0.5, { yaw: -Math.PI / 2 });
      P({ i: 150, o: SOLD(0), key: "s0", at: Cs(6.3, 0, 18.6), fo: stand(ex<Expr>(t, [0, "neutral"], [T_BADGE, "grin"]), { prop: "brushUp", headTilt: -0.05 + 0.04 * Math.sin(t * 6) }) });
      bear(1, "w", Cs(5.4, 0, 16.3), { pose: "stand", face: ex<string>(t, [0, "curious"], [T_BADGE, "grin"]) as BearOpts["face"], look: 0.7 });
      front();
      break;
    }
    case 21: {
      // war's end: he sits alone at the camp's edge, watching the sun go down
      bear(1, "w", BEAR21, { pose: "sitBack" });
      flyers(BEAR21[0] + 10, 18, BEAR21[2] + 60, 4, 14, "crow", 1.4);
      break;
    }
    case 22: {
      // the fire: the men who raised him, quiet; the bear leans against his soldier
      const fire = Cc(-1.5, 0, 2.5);
      card(out, `fl${PH(t, 3, 6)}`, 300, 300, flameDraw(PH(t, 3, 6)), TT.add(fire, 0, 0.32, 0), 0.62, 0.62);
      card(out, "glw", 400, 400, glowDraw, TT.add(fire, 0, 0.5, 0.2), 2.4, 2.4, { soft: true });
      smoke("fire", TT.add(fire, 0, 0.9, 0), 4, 2.5, 0.8, 2.6, 0.3, 0, "120,110,110", 0.5);
      P({ i: 1, o: PIOTR, key: "p", at: Cc(0.4, 0, 1.8), fo: { mode: "sit", expr: ex<Expr>(t, [0, "sad"], [T_MEN, "teary"]), headTilt: 0.14 } });
      bear(1, "w", Cc(0.95, 0, 0.9), { pose: "sit", face: "sad", tilt: 0.18 }, 0.95);
      P({ i: 160, o: SOLD(1), key: "s1", at: Cc(-2.6, 0, 1.0), fo: { mode: "sit", expr: "sad", prop: "photo", headTilt: 0.2 } });
      P({ i: 161, o: SOLD(2), key: "s2", at: Cc(-3.4, 0, 2.6), fo: { mode: "sit", expr: "sad", headTilt: 0.16 } });
      break;
    }
    case 23: {
      // Edinburgh Zoo: visitors stroll in through the gate; far inside, the old bear sits by his den
      walker(170, CITZ(0), "c0", Zo(-0.6, 0.05, lerp(25, 17, clamp01((t - 57.0) / 2.0))), 0, -1, "smile", 1.3);
      walker(171, CITZ(1), "c1", Zo(0.7, 0.05, lerp(26.5, 18.5, clamp01((t - 57.0) / 2.0))), 0, -1, "smile", 1.3);
      bear(1, "w", BEARZ, { pose: "sit", face: "calm", grey: 0.6 });
      flyers(ZOO_X() + 4, 14, 3010, 3, 10, "gull", 1.0);
      break;
    }
    case 24: {
      // over his shoulder: old soldiers at the rail lean in and call to him, waving their berets
      bear(1, "w", BEARZ, { pose: "sitBack", grey: 0.6 });
      for (const [k, x, z] of [[0, -1.05, 9.0], [1, -0.12, 9.15], [2, 0.8, 8.95]] as const) P({ i: 180 + k, o: VET(k), key: `v${k}`, at: Zo(x, 0.05, z), fo: stand(ex<Expr>(t, [0, "smile"], [T_OLD + 0.2 * k, "laugh"]), { wave: k === 1 ? undefined : 0.5 + 0.5 * Math.sin(t * 5 + k), prop: k === 1 ? "cane" : undefined, headTilt: 0.08 }) });
      break;
    }
    case 25: {
      // he hears Polish: he gets up on his hind legs and lifts a paw to them
      const up = t > T_CALLED - 0.5;
      bear(1, "w", BEARZ, up ? { pose: "wave", face: "grin", grey: 0.6, wave: q(0.6 + 0.4 * Math.sin(t * 6), 10) } : { pose: "sit", face: "curious", grey: 0.6, look: 0.3, tilt: 0.12 });
      P({ i: 180, o: VET(0), key: "v0", at: Zo(-1.0, 0.05, 9.3), fo: stand("laugh", { wave: 0.6 + 0.4 * Math.sin(t * 5) }) });
      P({ i: 182, o: VET(2), key: "v2", at: Zo(2.7, 0.05, 9.2), fo: stand(ex<Expr>(t, [0, "smile"], [T_CALLED, "teary"]), { prop: "cane" }) });
      break;
    }
    case 26: {
      // 1963: snow on the empty enclosure; a beret left on the stone post
      card(out, "beret", 300, 200, beretDraw, TT.add(POSTZ, 0, 1.565, 0.0), 0.48, 0.32);
      break;
    }
    case 27: {
      // the final image: on the knoll against the sun, he holds a shell like the badge; a soldier salutes
      bear(1, "w", TT.add(SUNSET_HILL, 0, -0.09, 0), { pose: "shell", face: "smile", tilt: 0.04 * Math.sin(t * 1.5) });
      P({ i: 1, o: PIOTR, key: "p", at: TT.add(SUNSET_HILL, 1.35, -0.1, 0.1), fo: stand("proud", t > T_CORPORAL - 0.4 ? { gl: [-0.24, 0.6], gr: [0.23, 1.52], over: false, headTilt: -0.03 } : { headTilt: -0.03 }) });
      flyers(SUNSET_HILL[0] - 6, 14, SUNSET_HILL[2] + 40, 5, 12, "crow", 1.4);
      break;
    }
  }
  void [T_IRAN, T_POLISH, T_DRANK, T_SLEPT, T_BUT, T_PRIVATE, T_CARRY, T_WAR, T_HOME, T_NEITHER, T_EDIN, T_VISIT, T_DIED, T_END, MONAST, TRUCK, TAIL_Z, WALL_Z, shellDraw, bottleDraw, fxBurst, fxStars, CARD_K, thought, stampMark, FPS, mix, bodySide, bodyFront, profileDummy];
  return out;
};
const T_RULES0 = () => TT.T_RULES - 0.1;
const T_WOJ3 = () => TT.T_WOJ3;
const ZOO_X = () => TT.ZOO[0];
const profileDummy = 0;
modern(1943);
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
