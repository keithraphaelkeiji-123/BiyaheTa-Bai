// "Balloonfest" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { LOOKOUT, T_SEPT, FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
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
  T_LETGO, T_THREW, T_BACK, T_FUND, T_MAN, T_UNITED, T_WORLD, T_RECORD, T_HIRED, T_HELD, T_YEAR, T_LAUNCH, T_MILL2, T_NIGHT, T_VOL, T_STUD, T_FILLED, T_HELIUM,
  T_PACKED, T_STORM, T_LETGO2, T_EARLY, T_MAGIC, T_RAINBOW, T_SWALLOW, T_COLD, T_RAIN, T_DOWN, T_BURIED, T_HWY, T_AIRPORT, T_RUNWAY, T_HORSES, T_PANIC,
  T_COAST, T_SEARCH, T_MISSING, T_FISH, T_WATER, T_BOTH, T_DEAD, T_LAWSUIT, T_FOLLOW, T_RECORD2, T_STANDS, T_GUINNESS,
  Ci, Fa, Fm, Of, REL_HOOK, REL_DAY, NET, MAN2, STAGE, pro, STUD, ROPE, DRIVER, WORKER, HWY_Z, boatAt, TOWER,
} = TT;
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067", "#a8744e", "#8a5a3a", "#6a4430"];
/** the organizer: red blazer, a dark skirt, long brown hair, a clipboard */
const ORG: Outfit = { jacket: "#d0303a", pants: "#2a2e3a", boots: "#2a2020", hat: "long", hair: "#6a3a22", dress: "#2a2e3a", buttons: "#f4e2a0", skin: SK[1] };
/** the balloon man: a blue cap, a bright yellow shirt, khakis (the distinct silhouette of the story) */
const PRO: Outfit = { jacket: "#f6c42a", pants: "#d8c8a0", boots: "#5a3a22", hat: "cap", cap: "#2a6ad0", moustache: "#5a3a22", skin: SK[0] };
const STUDENT = (v: number): Outfit => ({ jacket: ["#e8323a", "#2a9a8a", "#8a4ad0", "#f2742a", "#2a7ae0", "#34b04a"][v % 6], pants: ["#3a5a8a", "#2a3a5a", "#4a4a52"][v % 3], boots: "#f4f2ea",
  hat: ["hair", "long", "cap", "beret", "hair", "long"][v % 6], hair: ["#3a2a22", "#c89a5a", "#1e1a18", "#8a4a2a", "#5a3a22", "#2a1e1a"][v % 6], cap: ["#f4f2ea", "#1e2a4a", "#c8282a"][v % 3], skin: SK[v % 6] });
const CROWD = (v: number): Outfit => ({ ...STUDENT(v + 2), jacket: ["#7a5a3a", "#3a5a7a", "#c8b48a", "#5a7a4a", "#8a3a3a", "#e8dcc4"][v % 6], hat: ["hair", "fedora", "long", "cap", "hair", "ladyhat"][v % 6], cap: ["#f6c42a", "#2a4a8a", "#e8323a"][v % 3] });
const SUIT: Outfit = { jacket: "#c8b48a", pants: "#3a3a42", boots: "#2a2020", hat: "hair", hair: "#3a2a22", moustache: "#3a2a22", buttons: "#5a4a3a", skin: SK[2] };
const CREW: Outfit = { jacket: "#f07a20", pants: "#1e2a4a", boots: "#1a1a1a", hat: "cap", cap: "#1e2a4a", buttons: "#f4f2ea", skin: SK[1] };
const CREW2: Outfit = { ...CREW, cap: "#f07a20", skin: SK[4], moustache: "#2a1e18" };
const RAMP: Outfit = { jacket: "#f07a20", pants: "#3a4a6a", boots: "#2a2020", hat: "cap", cap: "#f6c42a", belt: "#f4f2ea", skin: SK[3] };
const RIGGER: Outfit = { jacket: "#2a5a9a", pants: "#3a4a6a", boots: "#5a3a22", hat: "cap", cap: "#f07a20", beard: "#6a4a2a", skin: SK[1] };
const LAWYER: Outfit = { jacket: "#2a2e3a", pants: "#2a2e3a", boots: "#1a1a1a", hat: "hair", hair: "#8a8a8a", buttons: "#c8c8c8", sash: "#8a2a2a", skin: SK[0], build: "stout" };

// ---- drawings ----
/** a horse in profile facing right, 800 x 640 (hooves on y 620); k 0 = standing .. 1 = reared up on its hind legs */
const horse = (coat: string, mane: string, k: number, ph: number, blaze = true) => (p: Pen) => {
  const g = p.g, dark = mix(coat, INKC, 0.35);
  g.save(); g.translate(250, 600); g.rotate(-0.8 * k); g.translate(-250, -600);
  const leg = (x: number, y: number, bend: number, c: string, up = 0) => {
    const kx = x + 26 * bend + 26 * up, ky = y + 118 - 60 * up, fx = x + 4 + 60 * up * Math.sign(bend || 1), fy = y + 250 - 150 * up;
    p.line([[x, y], [kx, ky], [fx, fy]], c, 34); p.ell(fx, fy + 6, 22, 14, "#2a2420", 4);
  };
  // tail
  p.line([[200, 300], [150, 340 + 20 * Math.sin(ph * 6.28)], [140, 450 + 20 * Math.sin(ph * 6.28 + 1)]], mane, 40);
  // far legs
  leg(250, 370, -0.4, dark); leg(500, 370, 0.3, dark, k);
  // body
  p.ell(380, 320, 200, 100, coat, 8);
  // near legs
  leg(280, 380, 0.4, coat); leg(530, 380, -0.3 + k, coat, k * 0.9);
  // neck and head (the head tosses on the panic)
  const hx = 650 + 10 * k, hy = 150 - 30 * k;
  p.poly([[500, 260], [560, 230], [hx - 10, hy + 10], [hx + 40, hy + 60], [600, 330], [540, 350]], coat, 8);
  g.save(); g.translate(hx + 20, hy + 30); g.rotate(0.5 - 0.3 * k + 0.1 * Math.sin(ph * 6.28));
  p.ell(30, 20, 90, 42, coat, 8); p.ell(100, 30, 34, 30, mix(coat, "#ffffff", 0.15), 6);
  p.poly([[-40, -20], [-22, -78], [-4, -24]], coat, 6);
  if (blaze) p.poly([[30, -8], [90, 10], [96, 30], [30, 10]], "#f4f2ea", 0);
  p.ell(10, 2, 13, 13, "#ffffff", 4); p.ell(12 + 3 * k, 2, 7, 8, INKC, 0);
  p.ell(118, 34, 6, 5, INKC, 0);
  g.restore();
  // mane
  for (let i = 0; i < 6; i++) { const u = i / 5; p.line([[520 + 120 * u, 250 - 100 * u], [500 + 120 * u - 30, 250 - 100 * u + 20 + 10 * Math.sin(ph * 6.28 + i)]], mane, 22); }
  g.restore();
};
/** rain: a few slanted streaks, 200 x 600 */
const rainDraw = (ph: number) => (p: Pen) => { const g = p.g; g.strokeStyle = "rgba(225,232,245,0.75)"; g.lineCap = "round"; g.lineWidth = 5; for (let i = 0; i < 5; i++) { const x = 20 + i * 40, y = ((i * 137 + ph * 600) % 600); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 18, y + 120); g.stroke(); } };
/** binoculars held to the eyes, 300 x 160 */
const binoc = (p: Pen) => { p.ell(80, 90, 60, 58, "#2a2e34", 7); p.ell(220, 90, 60, 58, "#2a2e34", 7); p.poly([[110, 60], [190, 60], [190, 110], [110, 110]], "#3a3e44", 6); p.ell(80, 90, 34, 32, "#5a7a9a", 4); p.ell(220, 90, 34, 32, "#5a7a9a", 4); };
/** a bunch of balloons pulled over by the wind; the strings meet at the lower left (150, 560), 700 x 700 */
const bunch = (cols: string[], ph: number) => (p: Pen) => {
  const at = cols.map((_, i) => [330 + 78 * (i % 3) + 30 * Math.sin(ph * 6.28 + i), 330 - 95 * Math.floor(i / 2) + 50 * (i % 2) + 16 * Math.cos(ph * 6.28 + i * 2)] as [number, number]);
  for (const [x, y] of at) p.stroke([[150, 560], [(150 + x) / 2 + 20, (560 + y) / 2 + 30], [x, y + 60]], 6, "#f4f2ea");
  at.forEach(([x, y], i) => { p.ell(x, y, 64, 76, cols[i], 9); p.ell(x - 22, y - 26, 13, 19, "rgba(255,255,255,0.75)", 0); });
};
const looseB = (c: string) => (p: Pen) => { p.stroke([[100, 160], [90, 200], [112, 250]], 6, "#f4f2ea"); p.ell(100, 90, 66, 78, c, 9); p.ell(76, 62, 12, 18, "rgba(255,255,255,0.75)", 0); };
/** a lightning bolt, 300 x 800 */
const bolt = (p: Pen) => { p.poly([[150, 0], [90, 330], [170, 320], [60, 800], [230, 260], [150, 270], [220, 0]], "#f4f6ff", 0); };
/** a legal document: title, lines, a signature, 600 x 800 */
const legal = (title: string, sub: string) => (p: Pen) => {
  p.poly([[14, 14], [586, 10], [590, 790], [10, 786]], "#f8f6ee", 8);
  label(p, title, 300, 90, 76, "#1e1e2a", "serif", 520); label(p, sub, 300, 160, 34, "#4a4a5a", "serif", 520);
  for (let i = 0; i < 10; i++) p.stroke([[70, 230 + i * 40], [530 - (i % 3) * 50, 230 + i * 40]], 5, "#9a98a0");
  const sig: [number, number][] = []; for (let i = 0; i < 26; i++) { const u = i / 25; sig.push([90 + u * 220, 700 - 22 * Math.sin(u * 17) - 10 * Math.cos(u * 7)]); } p.stroke(sig, 5, "#1a1a3a");
};
const motionL = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 14 * (i % 2), 30 + i * 46], [280 - 40 * (i % 2), 30 + i * 46]], 9, "#f4f0e4"); };
const crow = (ph: number) => (p: Pen) => { const w = 34 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 70], [130, 60], [180, 60 - w]], 12, "#1e1e24"); };
const gull = (ph: number) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 12, "#f8f8f4"); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 4, "#3a3a44"); };
/** a toy trophy held up (the balloon man's record), 240 x 300 */
const trophy = (p: Pen) => { for (const s of [-1, 1]) { const H: [number, number][] = [[120 + s * 52, 50], [120 + s * 98, 48], [120 + s * 100, 96], [120 + s * 44, 122]]; p.stroke(H, 26, INKC); p.stroke(H, 12, "#ffd84a"); } p.poly([[60, 30], [180, 30], [160, 150], [80, 150]], "#e8c040", 7);  p.poly([[105, 150], [135, 150], [140, 220], [100, 220]], "#d8b030", 6); p.poly([[60, 220], [180, 220], [180, 270], [60, 270]], "#5a3a22", 6); };
/** cheering confetti-like sparkle */
const sparkle = (k: number) => (p: Pen) => { const r = 120 * (0.6 + 0.4 * Math.sin(k * Math.PI)); p.poly([[150, 150 - r], [168, 132], [150 + r, 150], [168, 168], [150, 150 + r], [132, 168], [150 - r, 150], [132, 132]], "#fff6c0", 6); };
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => { const dd = Math.hypot(cam.pos.x - g.at[0], cam.pos.z - g.at[2]); if (dd < 1.0) return; put(cam, out, t, g); };
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, mode: "march" | "stroll" = "stroll", fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, fo, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else P({ i, o, key, at, fo: { mode, phase: q(((t * rate + hh(i, 3)) % 1), 24), expr }, blob: false });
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
  const birds = (cx: number, cy: number, cz: number, n = 3, r = 9, dark = true) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `${dark ? "crow" : "gull"}${ph}`, 200, 120, dark ? crow(ph) : gull(ph), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], 0.9, 0.54); } };
  /** rain streaks in a slab 3..14 m in front of the lens */
  const rain = (k: number) => {
    if (k < 0.55) return;
    const fwd = new THREE.Vector3(-cam.right.z, 0, cam.right.x); // horizontal forward (right x up)
    const n = Math.round(46 * k);
    for (let i = 0; i < n; i++) { const d = 3 + 11 * hh(i, 41), sx = (hh(i, 42) - 0.5) * d * 1.3, ph = PH(t + hh(i, 43), 1.6, 8);
      card(out, `rain${ph}`, 200, 600, rainDraw(ph), [cam.pos.x + fwd.x * d + cam.right.x * sx, cam.pos.y - 1 + 4 * hh(i, 44), cam.pos.z + fwd.z * d + cam.right.z * sx], 0.5 + 0.05 * d, 1.5 + 0.15 * d, { soft: true }); }
  };
  const cheer = (i: number, at: V3, t0: number, o: Outfit, key: string) => P({ i, o, key, at, fo: stand(ex<Expr>(t, [0, "smile"], [t0, "shock"], [t0 + 0.5, "laugh"]), { wave: t > t0 ? 0.6 + 0.35 * Math.sin(t * 7 + i) : 0, headTilt: t > t0 ? 0.08 : 0 }) });
  rain(s.storm ?? 0);

  switch (id) {
    case 1: {
      // hook: the crowd on the NE side of the square watches the net let go (profiles turned to the net), the tower behind
      for (let k = 0; k < 7; k++) { const at = Ci(-7.0 + 0.9 * (k % 4) + 0.6 * Math.floor(k / 4), 0.12, 3.8 - 1.0 * (k % 4) + 1.5 * Math.floor(k / 4));
        profile(20 + k, CROWD(k), `cr${k % 6}`, at, -0.6, -0.8, ex<Expr>(t, [0, "smile"], [REL_HOOK + 0.08 * k, "shock"], [REL_HOOK + 0.9, "laugh"]), { pose: t > REL_HOOK ? 1 : 0 }); }
      for (let k = 0; k < 4; k++) cheer(30 + k, Ci(5.5 + 1.2 * k, 0, 1.5 + 0.9 * (k % 2)), REL_HOOK + 0.1 * k, CROWD(k + 3), `cr${(k + 3) % 6}`);
      birds(-20, 26, -30, 4, 14);
      break;
    }
    case 2: {
      // the sky throws them back: a man in the street looks up, shocked, balloons tumbling around him
      const [x, , z] = MAN2;
      P({ i: 2, o: SUIT, key: "suit", at: Ci(x, 0, z), fo: stand(ex<Expr>(t, [0, "neutral"], [T_THREW - 0.3, "shock"], [T_BACK, "dazed"]), { prop: "bag", headTilt: 0.12, tilt: -0.04 * Math.sin(t * 6) }) });
      for (let k = 0; k < 3; k++) P({ i: 40 + k, o: CROWD(k + 1), key: `cr${(k + 1) % 6}`, at: Ci(x + 3.5 + 2.2 * k, 0, z - 4 - 1.5 * k), fo: stand(ex<Expr>(t, [0, "nervous"], [T_THREW, "shock"]), { wave: 0.9, headTilt: 0.1 }) });
      break;
    }
    case 3: {
      // the organizer on the stage with her clipboard; she points at the record sign on "world record"; crew set up below
      const at = Ci(STAGE[0] - 1.15, 1.3, STAGE[2] - 1.9);
      P({ i: 3, o: ORG, key: "org", at, fo: stand(ex<Expr>(t, [0, "smile"], [T_UNITED, "proud"], [T_WORLD, "grin"]), { prop: t > T_WORLD - 0.25 ? "point" : "paper", headTilt: 0.04 * Math.sin(t * 2.5) }) });
      walker(50, RIGGER, "rig", Ci(lerp(-2, 2.5, (t - 6.2) / 4.2), 0, -3.2), 1, 0, "stern", 1.5);
      P({ i: 51, o: STUDENT(1), key: "st1", at: Ci(STAGE[0] - 5.2, 0.12, STAGE[2] + 2.6), fo: stand(ex<Expr>(t, [0, "smile"], [T_RECORD, "laugh"]), { prop: "sack", wave: t > T_RECORD ? 0.7 : 0 }) });
      if (t > T_RECORD && t < T_RECORD + 0.5) card(out, `spk${PH(t, 4, 4)}`, 300, 300, sparkle(PH(t, 4, 4)), Ci(12.2, 3.6, -8.7), 0.7, 0.7);
      break;
    }
    case 4: {
      // low hero: the balloon man strides in, grinning; on "held it" he lifts his little trophy
      const p = pro(t);
      if (t < T_HELD - 0.3) walker(4, PRO, "pro", p, 0, -1, ex<Expr>(t, [0, "smile"], [T_MAN, "grin"]), 1.7, "march");
      else { P({ i: 4, o: PRO, key: "pro", at: p, fo: stand("proud", { gr: [0.42, 1.72 + 0.04 * Math.sin(t * 7)], headTilt: -0.05 }) }); card(out, "trophy", 240, 300, trophy, near(p, 1.9 + 0.04 * Math.sin(t * 7), 0.42, 0.3), 0.48, 0.6); }
      P({ i: 3, o: ORG, key: "org", at: Ci(1.4, 0, 6.6), fo: stand(ex<Expr>(t, [0, "smile"], [T_HIRED, "grin"]), { wave: 0.5 }) });
      break;
    }
    case 5: {
      // flashback: a fair a year earlier; the crowd cheers, the balloon man throws his arms up as the balloons go
      for (let k = 0; k < 8; k++) cheer(60 + k, Fa(-9 + (k % 4) * 2.2, 0, 11 + 1.6 * Math.floor(k / 4) + (k % 2) * 0.5), T_YEAR + 0.6 + 0.08 * k, CROWD(k), `cr${k % 6}`);
      P({ i: 4, o: PRO, key: "pro", at: Fa(-4.2, 0, 15.2), fo: stand(ex<Expr>(t, [0, "proud"], [T_LAUNCH, "laugh"]), { wave: t > T_LAUNCH ? 1 : 0.3, headTilt: 0.1 }) });
      birds(6, 30, -20, 3, 12, false);
      break;
    }
    case 6: {
      // night, high: rows of volunteers at helium tanks along the net's north and east sides
      for (let k = 0; k < 18; k++) {
        const north = k < 11, at: V3 = north ? Ci(NET.x0 + 2 + k * 2.6, 0.12, NET.z1 + 1.6) : Ci(NET.x1 + 1.8, 0.12, NET.z0 + 2 + (k - 11) * 3.6);
        veh("tank", "", north ? [at[0] - 0.45, 0.12, at[2] - 0.2] : [at[0] - 0.2, 0.12, at[2] + 0.45], 0);
        P({ i: 70 + k, o: STUDENT(k), key: `st${k % 6}`, at, fo: stand(ex<Expr>(t, [0, "smile_closed"], [T_VOL + 0.07 * k, "smile"], [T_STUD + 0.05 * k, "grin"]), { prop: k % 3 ? "hold" : "sack", headTilt: 0.06 * Math.sin(t * 3 + k), tilt: 0.03 * Math.sin(t * 2 + k) }) });
      }
      for (let k = 0; k < 4; k++) walker(90 + k, STUDENT(k + 2), `st${(k + 2) % 6}`, Ci(-30 + ((t * 1.3 + k * 9) % 34), 0.12, NET.z1 + 4.5 + (k % 2)), 1, 0, "smile", 1.5);
      break;
    }
    case 7: {
      // close: a student fills a balloon at the tank, ties it, tosses it over into the net; others work behind her
      veh("tank", "", [STUD[0] - 0.62, 0.12, STUD[2] + 0.25], 0);
      const tossing = t > T_PACKED - 0.1;
      P({ i: 5, o: STUDENT(4), key: "stHero", at: STUD, fo: stand(ex<Expr>(t, [0, "smile_closed"], [T_FILLED, "smile"], [T_HELIUM, "whistle"], [T_PACKED, "laugh"]), { gl: tossing ? undefined : [-0.46, 1.46], prop: tossing ? undefined : "hold", wave: tossing ? clamp01((t - T_PACKED + 0.1) / 0.3) : 0, headTilt: 0.05 * Math.sin(t * 2.4) }) });
      for (let k = 0; k < 4; k++) { const at = Ci(STUD[0] - 3.2 - 2.4 * k, 0.12, STUD[2] - 1.2 + 0.3 * (k % 2)); veh("tank", "", [at[0] - 0.5, 0.12, at[2] - 0.1], 0); P({ i: 80 + k, o: STUDENT(k), key: `st${k % 6}`, at, fo: stand(k % 2 ? "smile" : "grin", { prop: "hold", headTilt: 0.06 * Math.sin(t * 3 + k) }) }); }
      break;
    }
    case 8: {
      // the storm rolls in over the lake: lightning far out, birds wheel over the rooftops
      if (t > T_STORM && t < T_STORM + 0.16) card(out, "bolt", 300, 800, bolt, Ci(-60, 60, 520), 30, 80, { soft: true });
      {
        const [x, , z] = LOOKOUT, gust = Math.sin(t * 5) * 0.5 + Math.sin(t * 8.3) * 0.3, cols = ["#e8323a", "#f6c42a", "#2a7ae0", "#34b04a", "#8a4ad0"];
        P({ i: 12, o: STUDENT(2), key: "stWind", at: Ci(x, 0, z), fo: stand(ex<Expr>(t, [0, "neutral"], [T_SEPT + 0.5, "nervous"], [T_STORM, "shock"]), { gr: [0.35, 1.45], tilt: 3 + 1.5 * gust, headTilt: 0.5 * gust }) });
        // the wind drags his balloons sideways, strings to his raised hand
        card(out, `bunch${PH(t, 1.6, 12)}`, 700, 700, bunch(cols, PH(t, 1.6, 12)), near(Ci(x, 0, z), 1.83, 0.7, 0.1), 1.25, 1.25);
        // loose balloons and paper torn along by the gusts
        for (let k = 0; k < 7; k++) { const u = (t * (0.35 + 0.1 * hh(k, 5)) + hh(k, 6)) % 1; card(out, `loose${k % 5}`, 200, 260, looseB(cols[k % 5]), [x + 9 - 18 * u, 1.5 + 5 * hh(k, 7) + 0.5 * Math.sin(t * 4 + k), z + 3 + 7 * hh(k, 8)], 0.42, 0.55, { rot: 0.9 }); }
      }
      birds(LOOKOUT[0], 13, 246, 5, 10);
      break;
    }
    case 9: {
      // close: the rigger hauls on the release line; on "let go" he yanks it and the net's top springs open
      const yank = t > T_LETGO2 - 0.05 ? 1 : 0;
      P({ i: 6, o: RIGGER, key: "rig", at: Ci(ROPE[0], 0, ROPE[2]), fo: stand(ex<Expr>(t, [0, "stern"], [T_LETGO2 - 0.05, "angry"], [T_EARLY, "grin"]), { gl: [0.36, 0.84], gr: [0.47, 1.1], tilt: yank ? -6 : 0.5 * Math.sin(t * 5), headTilt: yank ? -0.06 : 0 }) });
      if (yank && t < T_LETGO2 + 0.4) card(out, "yankL", 300, 220, motionL, near(Ci(ROPE[0], 0, ROPE[2]), 1.5, -0.5, 0.2), 0.5, 0.34, { soft: true });
      P({ i: 3, o: ORG, key: "org", at: Ci(ROPE[0] - 2.4, 0, ROPE[2] + 1.4), fo: stand(ex<Expr>(t, [0, "nervous"], [T_LETGO2, "shock"]), { prop: "phone" }) });
      break;
    }
    case 10: {
      // spectacle: the crowd in the foreground throws up their arms as the rainbow wall rises and swallows the tower
      for (let k = 0; k < 6; k++) cheer(100 + k, Ci(6 + 1.3 * k, 0.12, 16 - 0.9 * k + (k % 2) * 0.6), 30.0 + 0.1 * k, CROWD(k), `cr${k % 6}`);
      for (let k = 0; k < 3; k++) { const ph = PH(t + k * 0.2, 3, 4); if (t > T_RAINBOW) card(out, `spk${ph}`, 300, 300, sparkle(ph), Ci(TOWER.x + 8 * k - 8, 40 + 14 * k, TOWER.z + 14), 4, 4); }
      break;
    }
    case 11: { birds(0, 40, 0, 4, 30); break; }
    case 12: {
      // the highway: cars stopped in the balloons, a driver out of his car, staring
      const lanes = [HWY_Z - 5.6, HWY_Z - 2, HWY_Z + 2, HWY_Z + 5.6], cols = ["#a83a2a", "#3a5a8a", "#d8d0b8", "#2a6a4a", "#8a8a90", "#6a3a6a", "#c8a040"];
      for (let k = 0; k < 9; k++) { const ln = k % 4, x = -34 + k * 7.5 + (ln % 2) * 3; if (Math.abs(x - DRIVER[0]) < 3 && ln === 1) continue; veh("car", cols[k % 7], [x, 0.1, lanes[ln]], ln < 2 ? Math.PI / 2 : -Math.PI / 2, { lights: true }); }
      veh("car", "#c8282a", [DRIVER[0] - 2.4, 0.1, HWY_Z - 2], Math.PI / 2, { lights: true });
      veh("car", "#3a7ac8", [DRIVER[0] - 7.0, 0.1, HWY_Z - 1.6], Math.PI / 2 - 0.12, { lights: true }); for (let k = 0; k < 4; k++) { const a = (t * 0.7 + k / 4) % 1; card(out, `stm${k % 2}`, 400, 300, puffDraw(k, 1 - 0.75 * a, "236,238,244"), Ci(DRIVER[0] - 4.8 + 0.3 * Math.sin(k * 3), 1.0 + 1.7 * a, HWY_Z - 1.5), 1.0 + 0.9 * a, 0.75 + 0.7 * a); }
      P({ i: 7, o: SUIT, key: "suit", at: Ci(DRIVER[0] + 1.5, 0.1, DRIVER[2] + 0.3), fo: stand(ex<Expr>(t, [0, "shock"], [T_HWY, "dazed"]), { wave: 0.8, headTilt: 0.1 }) });
      break;
    }
    case 13: {
      // the runway: a ground worker behind the barrier waves the stop signal, balloons all over the tarmac
      veh("barrier", "", Ci(WORKER[0] - 3.0, 0, WORKER[2] + 1.6), Math.PI);
      P({ i: 8, o: RAMP, key: "ramp", at: Ci(WORKER[0], 0, WORKER[2]), fo: stand(ex<Expr>(t, [0, "stern"], [T_RUNWAY, "angry"]), { wave: 0.6 + 0.4 * Math.sin(t * 6), headTilt: -0.04 }) });
      break;
    }
    case 14: {
      // the farm: two horses rear and wheel as balloons drop into the paddock
      const k1 = t > T_HORSES ? smooth((t - T_HORSES) / 0.35) * (0.75 + 0.25 * Math.sin((t - T_HORSES) * 5)) : 0.06 * Math.sin(t * 3);
      const k2 = t > T_PANIC ? smooth((t - T_PANIC) / 0.35) * (0.7 + 0.3 * Math.sin((t - T_PANIC) * 6 + 1)) : 0;
      card(out, `hz1_${q(k1, 12)}_${PH(t, 2, 4)}`, 800, 640, horse("#7a4a2a", "#2a1a12", k1, PH(t, 2, 4)), Fm(-1.6, 1.5, 0.6), 3.3, 2.64, { yaw: -0.28 });
      card(out, `hz2_${q(k2, 12)}_${PH(t + 0.4, 2, 4)}`, 800, 640, horse("#e8e0d0", "#8a8478", k2, PH(t + 0.4, 2, 4), false), Fm(2.4, 1.5, -2.2), -3.3, 2.64, { yaw: -0.4 });
      for (const [x, z] of [[-1.6, 0.6], [2.4, -2.2]] as const) blob(out, Fm(x, 0, z)[0], 0, Fm(x, 0, z)[2], 1.8);
      birds(Fm(0, 0, 0)[0], 18, -10, 3, 12);
      break;
    }
    case 15: {
      // aerial: the Coast Guard boat crawls through the balloons; two crew on deck
      const b = boatAt(t);
      veh("cgboat", "", b, Math.PI / 2, { roll: 0.02 * Math.sin(t * 1.2), pitch: 0.012 * Math.sin(t * 0.9), lights: true });
      P({ i: 9, o: CREW, key: "crew", at: [b[0] + 4.2, b[1] + 1.2, b[2] + 0.6], fo: stand("stern", { prop: "point" }), blob: false });
      P({ i: 10, o: CREW2, key: "crew2", at: [b[0] - 4.6, b[1] + 1.2, b[2] - 0.4], fo: stand("nervous"), blob: false });
      break;
    }
    case 16: {
      // over the shoulder: a crewman at the bow scans the water through binoculars
      const b = boatAt(t);
      veh("cgboat", "", b, Math.PI / 2, { roll: 0.02 * Math.sin(t * 1.2), pitch: 0.012 * Math.sin(t * 0.9), lights: true });
      const at: V3 = [b[0] + 5.2, b[1] + 1.2, b[2] + 1.4];
      { const up = t > T_WATER + 0.5 && t < T_WATER + 1.1 ? 0.28 : 0; P({ i: 9, o: CREW, key: "crew", at, blob: false, fo: stand(ex<Expr>(t, [0, "stern"], [T_WATER, "nervous"]), { gl: [-0.23, 1.4 - up], gr: [0.23, 1.4 - up], headTilt: 0.05 * Math.sin(t * 1.4) }) });
      card(out, "binoc", 300, 160, binoc, near(at, 1.41 - up, 0, 0.3), 0.46, 0.25); }
      break;
    }
    case 17: { birds(146, 9, 262, 2, 10, false); break; }
    case 18: {
      // the lawsuits: a lawyer at his desk slaps one document after another onto the pile
      P({ i: 11, o: LAWYER, key: "law", at: Of(0, 0.32, 1.0), fo: { mode: "sit", expr: ex<Expr>(t, [0, "stern"], [T_LAWSUIT, "angry"], [T_FOLLOW, "stern"]), prop: "paperUp", blink: lidAt(t, 11) } });
      const n = Math.min(4, Math.floor((t - 53.2) / 0.35) + 1);
      for (let k = 0; k < n; k++) card(out, `law${k}`, 600, 800, legal(k % 2 ? "COMPLAINT" : "LAWSUIT", "Court of Common Pleas"), Of(-0.1 + 0.05 * k, 0.815 + 0.006 * k, 0.05 - 0.03 * k), 0.42, 0.56, { flat: true, rot: Math.PI + 0.12 * (k % 3) - 0.1 });
      break;
    }
    case 19: {
      // the record on the wall; the organizer, years on, looks up at it
      P({ i: 3, o: ORG, key: "org", at: Of(-3.1, 0, 2.3), fo: stand(ex<Expr>(t, [0, "soft"], [T_STANDS, "smile"], [T_GUINNESS, "nervous"]), { headTilt: -0.06 }) });
      break;
    }
    case 20: { birds(-30, 50, -40, 3, 16); break; }
  }
  void [T_LETGO, T_FUND, T_RECORD2, T_YEAR, T_MILL2, T_NIGHT, T_SWALLOW, T_MAGIC, T_COLD, T_RAIN, T_DOWN, T_BURIED, T_AIRPORT, T_COAST, T_SEARCH, T_MISSING, T_FISH, T_BOTH, T_DEAD, REL_DAY, DRIVER, WORKER, FPS, lerp];
  return out;
};
modern();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
