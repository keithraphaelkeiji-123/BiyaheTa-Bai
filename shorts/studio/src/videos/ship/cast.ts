// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, fxRing, fxSplash, fxPuff, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, VD, CABIN, h, onShip, boatAt, T_ICE, T_BABY, T_GRAB, T_MINE, T_BRUSH, T_JUMP, T_HEAD, T_LIVE, T_MISS, T_RAM } from "./story";
import { LIGHTS } from "./lights";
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
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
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


export type Stage = { places: Place[]; fx: FxPlace[] };
/** the wall clock's time (world.ts sets it; minutes since midnight) */

// ---------------- our cast (all original; white heads) ----------------
const W = "#ffffff";
const VIOLET: Outfit = { jacket: "#2f3a5c", dress: "#2f3a5c", pants: "#2f3a5c", boots: "#1f1a1a", hat: "long", hair: "#5a3426", skin: W, buttons: "#e8e4d8" };
const NURSE: Outfit = { jacket: "#f2f2ee", dress: "#e8e8e2", pants: "#e8e8e2", boots: "#2a2420", hat: "bonnet", hair: "#5a3426", skin: W, buttons: "#d23a32" };
const NURSE_HURT: Outfit = { ...NURSE, bandage: true };
const OLDV: Outfit = { ...VIOLET, jacket: "#3a4a6a", dress: "#3a4a6a", hair: "#b4b4bc" };
const FOLK: Outfit[] = [
  { jacket: "#6a7a5a", pants: "#4a4a3a", boots: "#3a2a20", hat: "cap", cap: "#5a5a4a", skin: W },
  { jacket: "#8a5a6a", dress: "#7a4a5a", pants: "#3b3f52", boots: "#3a2a20", hat: "long", hair: "#1f1a1a", skin: W },
  { jacket: "#c9c0a8", pants: "#5a5040", boots: "#3a2a20", hat: "hair", hair: "#2a2222", skin: W },
  { jacket: "#3f5a7a", dress: "#9ab0c8", pants: "#3b3f52", boots: "#3a2a20", hat: "long", hair: "#7a4a2a", skin: W },
  { jacket: "#e8e4d8", pants: "#3a3d47", boots: "#2a2420", hat: "hair", hair: "#1f1a1a", skin: W },
];
const KICK = (t: number, t0: number) => t >= t0 - LEAD;

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  const pl = person(cam, { i: g.i, o: g.o, okey: g.key }, x, y, z, { side: false, mirror: false }, fo, {}, sc);
  if (g.roll !== undefined) pl.roll = g.roll;
  out.places.push(pl);
  if (g.blob !== false) blob(out, x, y, z, sc);
};
const ex = (t: number, ...steps: [number, Expr][]): Expr => { let e = steps[0][1]; for (const [ts, x] of steps) if (t >= ts - LEAD) e = x; return e; };
const card = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra });
const stars = (out: Stage, u: number, at: V3, s: number) => card(out, `stars${q(u % 1, 30)}`, 600, 600, (p) => fxStars(p, q(u % 1, 30)), at, s, s);
const burstFx = (out: Stage, u: number, at: V3, s: number, c = "#ffffff") => card(out, `burst${c}${q(u, 30)}`, 500, 500, (p) => fxBurst(p, q(u, 30), c), at, s, s);
const splash = (out: Stage, u: number, at: V3, s: number) => card(out, `splash${q(u, 30)}`, 600, 600, (p) => fxSplash(p, q(u, 30)), at, s, s);
const puff = (out: Stage, u: number, at: V3, s: number) => card(out, `puff${q(u, 30)}`, 500, 500, (p) => fxPuff(p, q(u, 30)), at, s, s, { soft: true });
const phase = (t: number, k = 0, rate = 1.6) => q(((t * rate + k) % 1), 30);
const toward = (cam: CamInfo, at: V3, d: number): V3 => { const dx = cam.pos.x - at[0], dy = cam.pos.y - at[1], dz = cam.pos.z - at[2], n = Math.hypot(dx, dy, dz) || 1; return [at[0] + (dx / n) * d, at[1] + (dy / n) * d, at[2] + (dz / n) * d]; };

/** the baby: a white bundle with a tiny sleeping face */
const baby = (p: Pen) => {
  const g = p.g;
  p.ell(150, 110, 120, 80, "#f6f2e8", 12);
  p.ell(95, 100, 52, 50, "#ffffff", 10);
  g.strokeStyle = "#1a1a22"; g.lineWidth = 6; g.lineCap = "round";
  for (const x of [80, 108]) { g.beginPath(); g.arc(x, 98, 8, 0.2, Math.PI - 0.2); g.stroke(); }
  g.strokeStyle = "#e0d6c0"; g.lineWidth = 8; g.beginPath(); g.moveTo(160, 50); g.quadraticCurveTo(200, 110, 170, 180); g.stroke();
};
/** a little liner icon with a year (the hook) */
const shipIcon = (k: number) => (p: Pen) => {
  const g = p.g, cols = ["#f6d36b", "#9fd0ff", "#ff9b8a"];
  p.ell(200, 200, 190, 190, cols[k], 12);
  const hull: [number, number][] = [[70, 220], [330, 220], [300, 270], [100, 270]];
  p.poly(hull, k === 2 ? "#f4f2ec" : "#1e2026", 9);
  p.poly([[110, 190], [290, 190], [290, 222], [110, 222]], "#f6f3ea", 8);
  for (let i = 0; i < (k === 2 ? 4 : 4); i++) p.poly([[130 + i * 40, 120], [156 + i * 40, 120], [152 + i * 40, 190], [134 + i * 40, 190]], "#d9a441", 7);
  if (k === 2) { g.fillStyle = "#d23a32"; g.fillRect(190, 228, 24, 34); g.fillRect(180, 238, 44, 14); }
  g.fillStyle = "#1a1a22"; g.font = "bold 64px sans-serif"; g.textAlign = "center"; g.fillText(["1911", "1912", "1916"][k], 200, 340);
};
/** the pageant sash title */
const sash = (p: Pen) => {
  const g = p.g;
  p.poly([[20, 40], [980, 40], [940, 110], [980, 180], [20, 180], [60, 110]], "#e8574a", 12);
  g.fillStyle = "#ffffff"; g.font = "bold 92px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("MISS UNSINKABLE", 500, 114);
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], f = Math.round(t * FPS);
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const deck = (dx: number, dz = 0): V3 => onShip(id, t, h(VD, dx, 0, dz));
  const inBoat = (dx: number, dz = 0): V3 => { const b = boatAt(id, t)!; return [b[0] + dx, 0.5 + 0.05 * Math.sin(t * 2.1), b[2] + dz]; };
  switch (id) {
    case 1: {
      P({ i: 1, o: VIOLET, key: "violet", at: deck(0), fo: { mode: "stand", expr: ex(t, [0, "neutral"], [3.67, "proud"]), facing: 0 } });
      for (let k = 0; k < 3; k++) { const t0 = 3.67 + k * 0.22, u = clamp01((t - t0) / 0.18); if (u > 0) { const sz = 0.62 * (u < 1 ? 1.25 * u : 1); card(out, `icon${k}`, 400, 400, shipIcon(k), toward(cam, onShip(id, t, h(VD, -0.75 + k * 0.75, 2.45, 0)), 0.3), sz, sz); } }
      break;
    }
    case 2: if (f >= 232) P({ i: 1, o: VIOLET, key: "violet", at: deck(0), fo: { mode: "stand", expr: ex(t, [0, "smile_closed"], [6.6, "smile"]), prop: "plate" } }); break;
    case 3: P({ i: 1, o: VIOLET, key: "violet", at: deck(0), fo: { mode: "stand", expr: ex(t, [0, "grin"], [11.2, "laugh"]), wave: q(0.5 + 0.5 * Math.sin(t * 8), 10) } }); break;
    case 4: {
      const u = (t - T_RAM) / 0.5;
      if (u > 0 && u < 1) { burstFx(out, u, [-10, 3.5, 4.4], 9, "#fff3b0"); puff(out, u, [-10, 2.5, 5], 8); }
      if (u > 0 && u < 2) splash(out, clamp01(u / 2), [-10, 0.6, 5.5], 7);
      P({ i: 1, o: VIOLET, key: "violet", at: onShip(id, t, [-6, 7, 3.0]), fo: { mode: "stand", expr: KICK(t, T_RAM) ? "shock" : "neutral" } });
      break;
    }
    case 5: P({ i: 1, o: VIOLET, key: "violet", at: deck(0), fo: { mode: "stand", expr: ex(t, [0, "neutral"], [15.95, "whistle"]), headTilt: t > 15.95 ? 8 : 0 } }); break;
    case 6: if (f >= 580) P({ i: 1, o: VIOLET, key: "violet", at: deck(0), fo: { mode: "stand", expr: ex(t, [0, "grin"], [19.5, "laugh"]), wave: q(0.5 + 0.5 * Math.sin(t * 9), 10) } }); break;
    case 7: if (t > T_ICE && t < T_ICE + 0.6) { const u = (t - T_ICE) / 0.6; burstFx(out, u, [31, 3, 6], 8, "#dff2ff"); puff(out, u, [31, 1.5, 7], 7); } break;
    case 8: {
      P({ i: 1, o: VIOLET, key: "violet", at: inBoat(0, 0), blob: false, fo: { mode: "sit", expr: ex(t, [0, "nervous"], [T_BABY, "shock"], [T_BABY + 0.8, "nervous"]), prop: t > T_BABY + 0.15 ? "hug" : null } });
      P({ i: 40, o: FOLK[1], key: "folk1", at: inBoat(-1.6, 0.1), blob: false, fo: { mode: "sit", expr: "sad" } });
      P({ i: 41, o: FOLK[0], key: "folk0", at: inBoat(1.6, -0.1), blob: false, fo: { mode: "sit", expr: "nervous" } });
      if (t > T_BABY - 0.35) { const u = clamp01((t - (T_BABY - 0.35)) / 0.45); const at = inBoat(0, 0); card(out, "baby", 300, 220, baby, toward(cam, [at[0] + 0.02, lerp(3.4, at[1] + 0.5, u * u), at[2]], 0.25), 0.55, 0.4); }
      break;
    }
    case 9: {
      if (f < 965) {
        P({ i: 1, o: VIOLET, key: "violet", at: inBoat(0, 0), blob: false, fo: { mode: "sit", expr: ex(t, [0, "sad"], [31.7, "teary"]), prop: "hug" } });
        const at = inBoat(0, 0); card(out, "baby", 300, 220, baby, toward(cam, [at[0], at[1] + 0.5, at[2]], 0.25), 0.55, 0.4);
      }
      break;
    }
    case 10: {
      const vx = deck(0), hasBaby = t < T_GRAB;
      P({ i: 1, o: VIOLET, key: "violet", at: vx, fo: { mode: "stand", expr: ex(t, [0, "soft"], [T_GRAB, "shock"], [39.0, "sad"]), prop: hasBaby ? "hug" : null } });
      if (hasBaby) card(out, "baby", 300, 220, baby, toward(cam, [vx[0], vx[1] + 0.85, vx[2]], 0.25), 0.55, 0.4);
      const wx = t < T_GRAB - 0.6 ? lerp(4.5, 1.1, smooth((t - 35.6) / 1.0)) : t < T_GRAB + 0.4 ? 1.1 : 1.1 + 1.2 * (t - T_GRAB - 0.4);
      const walking = t < T_GRAB - 0.6 || t > T_GRAB + 0.4;
      const wa = deck(wx, -0.5);
      P({ i: 44, o: FOLK[3], key: "folk3", at: wa, fo: { mode: walking ? "stroll" : "stand", phase: phase(t), expr: "stern", prop: hasBaby ? null : "hug", facing: t < T_GRAB ? -1 : 1 } });
      if (!hasBaby) card(out, "baby", 300, 220, baby, toward(cam, [wa[0], wa[1] + 0.85, wa[2]], 0.25), 0.55, 0.4);
      break;
    }
    case 11: P({ i: 1, o: VIOLET, key: "violet", at: deck(0), fo: { mode: "stand", expr: ex(t, [0, "stern"], [41.67, "grin"]), prop: t > 41.67 ? "point" : null } }); break;
    case 12: if (f >= 1392) P({ i: 1, o: NURSE, key: "nurse", at: deck(0), fo: { mode: "stand", expr: ex(t, [0, "smile_closed"], [47.0, "smile"]) } }); break;
    case 13: {
      const u = (t - T_MINE) / 0.7, at = onShip(id, t, [18, 0.5, 4.2]);
      if (u > 0 && u < 1) burstFx(out, u, [at[0], 3.5, at[2] + 0.5], 14, "#fff3b0");
      if (u > 0 && u < 2.6) splash(out, clamp01(u / 2.6), [at[0], 2, at[2] + 1.5], 16);
      if (u > 0.4 && u < 2.4) puff(out, clamp01((u - 0.4) / 2), [at[0] - 2, 6, at[2] + 1], 12);
      break;
    }
    case 14: {
      const at = h(CABIN, -0.2, 0, 0.8), got = t > T_BRUSH - 0.1;
      P({ i: 1, o: NURSE, key: "nurse", at, fo: { mode: "stand", expr: ex(t, [0, "nervous"], [52.3, "whistle"], [T_BRUSH, "grin"]), prop: got ? "toothUp" : null, look: t > 52.3 && !got ? 0.6 : 0 } });
      break;
    }
    case 15: {
      const b = boatAt(id, t)!;
      P({ i: 41, o: FOLK[0], key: "folk0", at: inBoat(-1.6, 0), blob: false, fo: { mode: "sit", expr: "shock" } });
      P({ i: 42, o: FOLK[4], key: "folk4", at: inBoat(1.6, 0), blob: false, fo: { mode: "sit", expr: "nervous" } });
      if (t < T_JUMP) P({ i: 1, o: NURSE, key: "nurse", at: inBoat(0, 0), blob: false, fo: { mode: "sit", expr: t > 56.5 ? "shock" : "nervous" } });
      else {
        const u = clamp01((t - T_JUMP) / 0.55);
        if (u < 1) P({ i: 1, o: NURSE, key: "nurse", at: [b[0] + 2.6 * u, 0.6 + 2.2 * Math.sin(Math.PI * u) - 0.8 * u, b[2] + 1.4 * u], blob: false, fo: { mode: "fall", expr: "shock" }, roll: -0.6 * u });
        const v = (t - T_JUMP - 0.55) / 0.7;
        if (v > 0 && v < 1) splash(out, v, [b[0] + 2.6, 0.8, b[2] + 1.4], 3);
      }
      for (const z of [-2, 2]) { const p = onShip(id, t, [-29.2, -1.3, z]); if (p[1] > -0.5 && Math.floor(t * 10) % 2 === 0) splash(out, phase(t, z, 2.2), [p[0], 0.3, p[2] + 1], 3.5); }
      break;
    }
    case 16: {
      P({ i: 1, o: NURSE_HURT, key: "nurseHurt", at: inBoat(0, 0), blob: false, fo: { mode: "sit", expr: ex(t, [0, "pained"], [60.1, "dazed"], [T_LIVE, "relief_open"]) } });
      P({ i: 41, o: FOLK[0], key: "folk0", at: inBoat(-1.6, 0), blob: false, fo: { mode: "sit", expr: "nervous" } });
      if (t > T_HEAD - 0.1 && t < T_LIVE) { const at = inBoat(0, 0); stars(out, t * 0.9, toward(cam, [at[0], at[1] + 2.0, at[2]], 0.2), 0.8); }
      break;
    }
    case 17: {
      P({ i: 1, o: OLDV, key: "oldv", at: deck(0), fo: { mode: "stand", expr: ex(t, [0, "smile_closed"], [62.7, "smile"], [64.9, "grin"]), prop: "plate" } });
      P({ i: 45, o: FOLK[2], key: "folk2", at: deck(2.4, -0.3), fo: { mode: "stand", expr: "smile" } });
      break;
    }
    case 18: break;
    case 19: {
      const at = deck(0);
      P({ i: 1, o: VIOLET, key: "violet", at, fo: { mode: "stand", expr: ex(t, [0, "smile_closed"], [T_MISS, "laugh"]), wave: t > T_MISS ? q(0.5 + 0.5 * Math.sin(t * 8), 10) : undefined } });
      if (t > T_MISS - 0.1) { const u = clamp01((t - T_MISS + 0.1) / 0.25); card(out, "sash", 1000, 220, sash, toward(cam, [at[0], at[1] + 2.45, at[2]], 0.4), 1.05 * (0.6 + 0.4 * u), 0.23 * (0.6 + 0.4 * u)); }
      if (t > T_MISS && t < T_MISS + 0.6) burstFx(out, (t - T_MISS) / 0.6, toward(cam, [at[0], at[1] + 1.5, at[2]], -0.4), 4.2, "#ffe066");
      break;
    }
  }
  void T_RAM; void puff;
  return out;
};
export { FPS };
