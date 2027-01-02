// "Waka Waka 2027" cast as lit flat sprites in the 3D world (same card system as the earlier shorts): the recurring
// Filipino tour escort (orange shirt, tan safari hat, PH flag), the tour group, a ranger, a guide, Lesedi dancers,
// and the animals as flat ink cards (lion, elephant, zebra, giraffe, penguin, seal).
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, fxSplash, fxCloud, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, lerp, Sv, Ai, Jb, Cp, Of, Fr, at, KOP, LW, VIL, LODGE, ELE, CRN, CN, BB, CG, CG_TOP, SI, HT, GP,
  jeep1X, planeRun, planeJob, walkX, lwX, jeep10X, jeep12X, planeCape, cabPos, heliPos, jeep29X, CAB0, CAB1, T_CABLE,
  T_ADV, T_CEBU, T_DAVAO, T_QATAR, T_WALK, T_DIG, T_BEAST, T_CARNI, T_LIONS, T_RHYTHM, T_DANCE, T_SAFARI, T_LUX, T_TWO4, T_ELE, T_ZEB,
  T_LION, T_LTWO, T_RIDE, T_TABLE, T_TASTE, T_CITY, T_HI, T_PENG, T_STAND, T_HOPE, T_SEAL, T_INCL, T_FLIGHTS, T_HOTELS, T_TOURS, T_MEALS,
  T_ENG, T_FIL, T_ESC, T_PRICES, T_PRICE, T_GROUPS, T_35, T_VISA, T_INS, T_TIPS, T_TAXES, T_EXTRA, T_SEATS, T_LIMITED, T_INQ, T_BOOK,
  T_BIYAHE, T_LETS, T_AFR2, T_TOGETHER, T_2027, T_MANDELA, T_FEEL, T_PERSON,
} from "./story";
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


/** the wall clock's time (world.ts sets it; minutes since midnight) */

export type Kind = "jeep" | "plane" | "cable" | "heli" | "boat" | "bus" | "jeepney";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number };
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
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra });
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




// ---------------- our cast (all original) ----------------
const PH = ["#e8b88a", "#d9a57a", "#c99067", "#f0c8a0"];
const SA = ["#7a4a2e", "#5a3420", "#8a5a3a", "#6a3e26"];
/** our lead: the Filipino tour escort, orange shirt, tan safari hat */
const ESC: Outfit = { jacket: "#f07a1e", pants: "#6a5a3a", boots: "#3a2a1a", hat: "fedora", cap: "#d8c08a", skin: PH[1], belt: "#3a2a1a", buttons: "#f4f0e4" };
const TOUR: Outfit[] = [
  { jacket: "#3ab0c8", pants: "#3a3a46", boots: "#f0f0f0", hat: "long", hair: "#1e1614", skin: PH[0], dress: "#3ab0c8" },
  { jacket: "#e8503a", pants: "#2a3a6a", boots: "#f0f0f0", hat: "cap", cap: "#f4f0e4", skin: PH[2] },
  { jacket: "#f0c040", pants: "#4a5a8a", boots: "#2a2a2a", hat: "long", hair: "#2a1e18", skin: PH[3] },
  { jacket: "#6a9a4a", pants: "#2a2a30", boots: "#f0f0f0", hat: "fedora", cap: "#e8dcc0", skin: PH[1], moustache: "#2a1e18" },
  { jacket: "#b85a9a", pants: "#3a3a46", boots: "#f0f0f0", hat: "long", hair: "#3a2a20", skin: PH[2], dress: "#b85a9a" },
  { jacket: "#3a5aa8", pants: "#8a7a5a", boots: "#2a2a2a", hat: "hair", hair: "#1a1414", skin: PH[0] },
  { jacket: "#f4f0e4", pants: "#3a4a6a", boots: "#f0f0f0", hat: "cap", cap: "#c8323a", skin: PH[3], build: "kid" },
];
const RANGER: Outfit = { jacket: "#7a7a4a", pants: "#5a5a3a", boots: "#3a2a1a", hat: "fedora", cap: "#5a4a2a", skin: SA[0], belt: "#3a2a1a" };
const GUIDE: Outfit = { jacket: "#2a6a8a", pants: "#3a3a46", boots: "#2a2020", hat: "cap", cap: "#2a6a8a", skin: SA[2], buttons: "#f4f0e4" };
const WAITER: Outfit = { jacket: "#f4f0e8", pants: "#2a2a30", boots: "#1a1a1a", hat: "hair", hair: "#1a1414", skin: SA[1], sash: "#c8323a" };
const DANCER = (k: number): Outfit => ({ jacket: ["#c8323a", "#e8a030", "#2a7a5a", "#3a5aa8"][k % 4], pants: "#1e1e24", boots: SA[k % 4], hat: k % 2 ? "long" : "hair", hair: "#1a1414", skin: SA[k % 4], sash: "#f0f0e8", belt: "#e8c030", ...(k % 2 ? { dress: ["#c8323a", "#e8a030", "#2a7a5a", "#3a5aa8"][k % 4] } : {}) });
const DRUMMER: Outfit = { jacket: "#e8c030", pants: "#1e1e24", boots: SA[1], hat: "hair", hair: "#1a1414", skin: SA[1], sash: "#c8323a" };

// ---- drawings ----
let TINT = "#ffffff", TK = 0;
const tc = (c: string) => (TK ? mix(c, TINT, TK) : c);
const ellPtsLocal = (cx: number, cy: number, rx: number, ry: number): [number, number][] => Array.from({ length: 48 }, (_, i) => [cx + rx * Math.cos((i / 48) * Math.PI * 2), cy + ry * Math.sin((i / 48) * Math.PI * 2)] as [number, number]);
/** an outlined limb: ink pass under a fill pass, so joints stay clean */
const limb = (p: Pen, pts: [number, number][], w: number, c: string, ink = 9) => { p.stroke(pts, w + 2 * ink); p.stroke(pts, w, c); };
const eye = (p: Pen, x: number, y: number, r: number) => { p.ell(x, y, r, r * 1.15, "#ffffff", 4); p.dot(x + r * 0.25, y + r * 0.1, r * 0.55); p.dot(x + r * 0.4, y - r * 0.2, r * 0.18, "#ffffff"); };
const lion = (ph: number, roar: number) => (p: Pen) => {
  const body = tc("#d8a04a"), dk = tc("#b07a32"), mane = tc("#8a4a1e"), mane2 = tc("#a85a24"), lt = tc("#f0d49a");
  const leg = (x: number, a: number, c: string) => { const k = x + 22 * Math.sin(a), f = x + 12 * Math.sin(a); limb(p, [[x, 240], [k, 330], [f, 396]], 34, c); p.ell(f + 10, 400, 26, 12, c, 7); };
  leg(185, ph * 6.28 + 3.14, dk); leg(415, ph * 6.28, dk);
  limb(p, [[122, 222], [84, 250], [68, 300], [74, 330]], 11, body, 6); p.ell(76, 338, 15, 20, mane, 6);
  p.ell(295, 232, 180, 80, body, 10); p.ell(300, 268, 130, 30, lt, 0);
  leg(215, ph * 6.28, body); leg(445, ph * 6.28 + 3.14, body);
  const sp: [number, number][] = []; for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 92 : 116; sp.push([458 + r * Math.cos(a), 172 + r * 1.02 * Math.sin(a)]); }
  p.poly(sp, mane, 9); p.ell(462, 174, 86, 90, mane2, 0);
  for (const [x, y] of [[436, 104], [512, 100]] as const) { p.ell(x, y, 20, 18, body, 6); p.ell(x, y + 2, 10, 9, dk, 0); }
  p.ell(484, 182, 62, 64, tc("#e4b462"), 8); p.ell(522, 216, 38, 27, lt, 6);
  eye(p, 474, 160, 11); eye(p, 522, 158, 10); p.stroke([[460, 140], [484, 146]], 6); p.stroke([[512, 140], [534, 144]], 6);
  p.poly([[510, 194], [536, 194], [523, 210]], "#3a2018", 4);
  for (const [x, y] of [[506, 222], [514, 230], [536, 222], [532, 231]] as const) p.dot(x, y, 2.5);
  if (roar > 0.05) { p.ell(522, 242, 26, 8 + 26 * roar, "#7a1a1a", 6); p.poly([[502, 232], [508, 248], [514, 232]], "#ffffff", 0); p.poly([[530, 232], [536, 248], [542, 232]], "#ffffff", 0); p.stroke([[460, 134], [486, 146]], 7); }
  else p.stroke([[504, 238], [522, 244], [540, 237]], 5);
};
const elephant = (ph: number) => (p: Pen) => {
  const c = tc("#8a8a98"), dk = tc("#6e6e7c"), lt = tc("#9e9eac"), nail = tc("#ece6d8");
  const leg = (x: number, a: number, col2: string) => { const dx = 22 * Math.sin(a); p.poly([[x - 36, 330], [x + 36, 330], [x + 32 + dx, 558], [x - 32 + dx, 558]], col2, 9); for (const o of [-18, 0, 18]) p.ell(x + dx + o, 550, 8, 6, nail, 3); };
  leg(220, ph * 6.28 + 3.14, dk); leg(470, ph * 6.28, dk);
  limb(p, [[104, 270], [86, 330], [84, 370]], 9, c, 5); p.ell(84, 384, 9, 16, "#3a3a44", 0);
  p.ell(320, 300, 230, 160, c, 11); p.ell(330, 380, 170, 50, dk, 0); p.ell(300, 230, 150, 50, lt, 0);
  leg(260, ph * 6.28, c); leg(510, ph * 6.28 + 3.14, c);
  // trunk: tapering, curled at the tip, with wrinkles
  const tr: [number, number][] = [[632, 268], [660, 330], [668, 400], [670, 460], [684, 508], [706, 522]];
  for (let i = 0; i < tr.length - 1; i++) p.stroke([tr[i], tr[i + 1]], 50 - i * 6 + 18);
  for (let i = 0; i < tr.length - 1; i++) p.stroke([tr[i], tr[i + 1]], 50 - i * 6, c);
  for (let k = 0; k < 6; k++) { const y = 360 + k * 24; p.stroke([[652 + k, y], [680 + k * 2, y + 4]], 3, dk); }
  p.ell(572, 232, 102, 112, c, 10);
  p.poly([[600, 300], [640, 318], [676, 314], [700, 296], [690, 326], [650, 338], [604, 322]], nail, 6);
  p.ell(508, 248, 84, 122, c, 9, 0, 360, -0.1); p.ell(514, 254, 58, 92, tc("#d8a0a8"), 0, 0, 360, -0.1);
  eye(p, 596, 202, 9); p.stroke([[580, 184], [606, 188]], 5);
};
const zebra = (ph: number) => (p: Pen) => {
  const w = tc("#f4f2ec"), k = "#1e1e24";
  const leg = (x: number, a: number) => { const kx = x + 22 * Math.sin(a), f = x + 12 * Math.sin(a); limb(p, [[x, 252], [kx, 336], [f, 404]], 24, w, 7); for (let i = 0; i < 3; i++) { const u = 0.3 + i * 0.2; p.stroke([[x + (kx - x) * u * 2 - 11, 270 + i * 40], [x + (kx - x) * u * 2 + 11, 266 + i * 40]], 7, k); } p.ell(f, 408, 15, 10, k, 0); };
  leg(180, ph * 6.28 + 3.14); leg(410, ph * 6.28);
  limb(p, [[120, 212], [100, 262], [92, 300]], 9, w, 5); p.ell(92, 312, 9, 16, k, 0);
  p.ell(290, 230, 165, 72, w, 10);
  p.clip(ellPtsLocal(290, 230, 165, 72), () => { for (let i = 0; i < 9; i++) p.stroke([[160 + i * 34, 160], [168 + i * 34 - 18, 230], [150 + i * 34 + 10, 304]], 14, k); });
  p.ell(290, 230, 165, 72, null, 10);
  leg(210, ph * 6.28); leg(440, ph * 6.28 + 3.14);
  p.poly([[420, 200], [470, 90], [520, 70], [548, 108], [480, 220]], w, 9);
  p.clip([[420, 200], [470, 90], [520, 70], [548, 108], [480, 220]], () => { for (let i = 0; i < 6; i++) p.stroke([[430 + i * 16, 96 + i * 22], [520 + i * 10, 110 + i * 22]], 10, k); });
  p.poly([[420, 200], [470, 90], [520, 70], [548, 108], [480, 220]], null, 9);
  const mn: [number, number][] = []; for (let i = 0; i <= 10; i++) { const u = i / 10; mn.push([418 + 64 * u - (i % 2 ? 10 : 0), 200 - 130 * u - (i % 2 ? 4 : 14)]); }
  p.stroke(mn, 12, k);
  p.ell(538, 100, 50, 32, w, 9, 0, 360, 30); p.ell(570, 116, 20, 17, "#2a2a2a", 5); p.dot(576, 108, 3, "#ffffff");
  p.poly([[500, 64], [506, 36], [520, 66]], w, 6); eye(p, 532, 88, 7);
};
const giraffe = (ph: number) => (p: Pen) => {
  const c = tc("#e8b84a"), sp = tc("#9a5a2a"), dk = tc("#7a4420");
  const leg = (x: number, a: number) => { const kx = x + 24 * Math.sin(a), f = x + 14 * Math.sin(a); limb(p, [[x, 468], [kx, 640], [f, 790]], 24, c, 7); p.ell(f, 794, 14, 9, dk, 0); };
  leg(130, ph * 6.28 + 3.14); leg(300, ph * 6.28);
  limb(p, [[90, 440], [74, 520], [72, 560]], 7, c, 5); p.ell(72, 572, 8, 16, dk, 0);
  p.ell(220, 450, 140, 72, c, 10);
  p.poly([[290, 420], [380, 120], [416, 130], [350, 470]], c, 10);
  p.stroke([[300, 410], [384, 128]], 10, dk);
  for (const [x, y, r] of [[160, 430, 22], [214, 470, 20], [262, 424, 22], [118, 462, 16], [312, 456, 16], [344, 330, 16], [360, 240, 14], [374, 170, 11], [330, 400, 15], [196, 420, 14]] as const) p.poly([[x - r, y - r * 0.5], [x - r * 0.2, y - r * 0.8], [x + r, y - r * 0.4], [x + r * 0.8, y + r * 0.6], [x - r * 0.4, y + r * 0.7]], sp, 0);
  leg(160, ph * 6.28); leg(330, ph * 6.28 + 3.14);
  p.ell(420, 110, 54, 30, c, 9, 0, 360, 20); p.ell(456, 124, 16, 13, tc("#c89a50"), 0);
  for (const x of [402, 422]) { p.stroke([[x, 86], [x - 2, 52]], 10); p.stroke([[x, 86], [x - 2, 54]], 5, c); p.dot(x - 2, 50, 8); }
  p.poly([[376, 92], [358, 78], [384, 82]], c, 5); eye(p, 424, 100, 7);
};
const penguin = (ph: number) => (p: Pen) => {
  // an African penguin facing us: black back and head, white face band curving from the brow round the cheek,
  // a black chest band, black speckles, pink patch above the eye, a short hooked black beak, flippers, webbed feet
  const sw = 4 * Math.sin(ph * 6.28), BK = "#1e1e26";
  p.ell(100, 182, 72, 104, BK, 9); // body
  p.ell(100, 200, 52, 80, "#fbfbf6", 0); // white belly
  p.stroke([[52, 150], [70, 128], [100, 122], [130, 128], [148, 150]], 9, BK); // chest band
  for (const [x, y] of [[86, 214], [112, 236], [94, 252], [120, 204]] as const) p.ell(x, y, 4, 4, BK, 0);
  p.poly([[30, 150], [44, 140], [36, 248], [24, 236]], BK, 5); p.poly([[170, 150], [156, 140], [164, 248], [176, 236]], BK, 5); // flippers
  p.ell(100, 82, 48, 46, BK, 8); // head
  p.stroke([[66, 62], [78, 52], [100, 50], [122, 52], [134, 62]], 8, "#fbfbf6"); // white brow band
  p.stroke([[60, 66], [58, 96], [70, 118]], 8, "#fbfbf6"); p.stroke([[140, 66], [142, 96], [130, 118]], 8, "#fbfbf6");
  p.ell(82, 72, 9, 6, "#f08a98", 0); p.ell(118, 72, 9, 6, "#f08a98", 0); // pink brow patches
  p.ell(84, 82, 7, 8, "#ffffff", 3); p.ell(116, 82, 7, 8, "#ffffff", 3); p.dot(85, 83, 4); p.dot(115, 83, 4);
  p.poly([[90, 96], [110, 96], [104, 116], [96, 116]], "#2a2a2a", 3); p.stroke([[92, 104], [108, 104]], 2, "#7a7a7a"); // beak
  for (const s of [-1, 1]) { const fx = 100 + s * 24 + s * sw; p.poly([[fx - 18, 286], [fx + 18, 286], [fx + 10, 276], [fx - 10, 276]], "#2a2a2a", 4); }
};
const seal = (k: number) => (p: Pen) => {
  // a Cape fur seal propped up on its front flippers, head raised: snout, little ear, whiskers
  const c = tc(k % 2 ? "#6a5444" : "#7a6450"), lt = tc(k % 2 ? "#8a7260" : "#9a826a"), dk = tc("#4a3a2e");
  p.poly([[24, 176], [70, 150], [140, 130], [196, 96], [222, 58], [252, 40], [262, 70], [248, 122], [214, 168], [150, 184], [60, 186]], c, 8);
  p.poly([[150, 150], [196, 120], [228, 92], [238, 128], [210, 168], [160, 178]], lt, 0);
  p.poly([[18, 170], [4, 150], [10, 186], [32, 186]], dk, 5);
  p.poly([[176, 160], [214, 194], [170, 194], [158, 172]], c, 6);
  p.ell(250, 44, 30, 24, c, 7); p.ell(282, 52, 20, 13, lt, 6); p.dot(298, 48, 5, "#1a1a1a");
  p.ell(236, 30, 6, 8, dk, 3); eye(p, 254, 36, 5);
  for (const dy of [-4, 2, 8]) p.stroke([[288, 56], [312, 54 + dy * 1.4]], 2);
};
const flagPH = (p: Pen) => {
  p.stroke([[20, 300], [20, 10]], 10, "#5a3a22");
  p.poly([[24, 14], [210, 14], [210, 66], [24, 66]], "#0038a8", 6); p.poly([[24, 66], [210, 66], [210, 118], [24, 118]], "#ce1126", 6);
  p.poly([[24, 14], [114, 66], [24, 118]], "#ffffff", 6); p.ell(52, 66, 13, 13, "#fcd116", 0);
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; p.stroke([[52 + 16 * Math.cos(a), 66 + 16 * Math.sin(a)], [52 + 24 * Math.cos(a), 66 + 24 * Math.sin(a)]], 4, "#fcd116"); }
  for (const [x, y] of [[34, 26], [34, 106], [96, 66]] as const) p.ell(x, y, 5, 5, "#fcd116", 0);
};
const skewer = (p: Pen) => { p.stroke([[40, 390], [40, 20]], 9, "#c8ccd4"); p.poly([[30, 20], [50, 20], [40, 2]], "#c8ccd4", 4); for (let i = 0; i < 4; i++) p.ell(40, 100 + i * 60, 30, 24, "#8a3a1e", 6); p.ell(40, 380, 14, 10, "#3a2a1a", 4); };
/** animal drawings tagged with their (quantised) pose, so each pose gets its own cached card and the animals actually move */
const tagged = <A extends number[]>(f: (...a: A) => (p: Pen) => void) => (...a: A) => Object.assign(f(...a), { tag: a.map((v) => Math.round(v * 12)).join("_") });
const lionT = tagged(lion), giraffeT = tagged(giraffe), elephantT = tagged(elephant), zebraT = tagged(zebra);
const flame = (k: number) => (p: Pen) => {
  // layered teardrop tongues: deep red outside, orange, yellow, a white-hot core; each licks at its own phase
  const tongue = (x: number, w: number, hgt: number, sway: number, fill: string) => { const pts: [number, number][] = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16, a = u * Math.PI; const yy = 392 - hgt * (1 - Math.cos(a)) / 2; const ww = w * Math.sin(a) * (1 - 0.55 * (1 - Math.cos(a)) / 2); pts.push([x - ww + sway * (1 - Math.cos(a)) / 2, yy]); }
    for (let i = 16; i >= 0; i--) { const u = i / 16, a = u * Math.PI; const yy = 392 - hgt * (1 - Math.cos(a)) / 2; const ww = w * Math.sin(a) * (1 - 0.55 * (1 - Math.cos(a)) / 2); pts.push([x + ww + sway * (1 - Math.cos(a)) / 2, yy]); }
    p.poly(pts, fill, 0); };
  for (let i = 0; i < 5; i++) { const x = 60 + i * 45, s = Math.sin(k * 6.28 + i * 1.7); tongue(x, 34, 250 + 80 * s, 26 * Math.sin(k * 6.28 * 2 + i), "#e8401e"); }
  for (let i = 0; i < 4; i++) { const x = 82 + i * 45, s = Math.sin(k * 6.28 + i * 2.3 + 1); tongue(x, 28, 190 + 60 * s, 20 * Math.sin(k * 12.6 + i * 1.3), "#ff8a24"); }
  for (let i = 0; i < 3; i++) { const x = 105 + i * 45, s = Math.sin(k * 6.28 + i * 1.1 + 2); tongue(x, 22, 130 + 40 * s, 14 * Math.sin(k * 12.6 + i), "#ffd040"); }
  tongue(150, 26, 80 + 20 * Math.sin(k * 6.28), 0, "#fff6c8");
};
const plateMeat = (p: Pen) => { p.ell(110, 70, 100, 56, "#f4f2ec", 7); p.ell(110, 70, 70, 38, "#e8e4dc", 3); p.ell(90, 66, 40, 22, "#8a3a1e", 5); p.ell(136, 74, 30, 18, "#a04a28", 5); p.ell(120, 50, 16, 10, "#4a8a3a", 3); };
const wineGlass = (fill: string) => (p: Pen) => { p.poly([[14, 10], [86, 10], [74, 90], [26, 90]], "#e8f4fa", 5); p.poly([[20, 46], [80, 46], [74, 88], [26, 88]], fill, 0); p.stroke([[50, 90], [50, 170]], 6, "#d8e8f0"); p.ell(50, 176, 30, 8, "#e8f4fa", 4); };
const suitcase = (c: string) => (p: Pen) => { p.poly([[20, 60], [140, 60], [140, 230], [20, 230]], c, 8); p.stroke([[60, 60], [60, 20], [100, 20], [100, 60]], 8, "#2a2a2a"); p.stroke([[20, 120], [140, 120]], 5, "#2a2a2a"); p.ell(40, 240, 10, 10, "#2a2a2a", 0); p.ell(120, 240, 10, 10, "#2a2a2a", 0); };
const djembe = (p: Pen) => { p.poly([[30, 40], [190, 40], [140, 170], [160, 280], [60, 280], [80, 170]], "#8a4a22", 8); p.ell(110, 40, 80, 20, "#f0e0c0", 7); for (let i = 0; i < 6; i++) p.stroke([[40 + i * 28, 50], [90 + i * 8, 170]], 3, "#e8c030"); };
const flashStar = (p: Pen) => { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 60 : 140; p.stroke([[150, 150], [150 + r * Math.cos(a), 150 + r * Math.sin(a)]], 12, "#ffffff"); } p.ell(150, 150, 40, 40, "#ffffff", 0); };
const motionL = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 14 * (i % 2), 30 + i * 46], [280 - 40 * (i % 2), 30 + i * 46]], 9, "#f4f0e4"); };
const grassTuft = (p: Pen) => { for (let i = 0; i < 7; i++) p.stroke([[60 + i * 6, 190], [20 + i * 18, 20 + (i % 3) * 20]], 7, i % 2 ? "#d8b05a" : "#b8904a"); };
const bird = (k: number) => (p: Pen) => { const w = 30 * Math.sin(k * 6.28); p.stroke([[10, 50 - w], [60, 60], [110, 50 - w]], 9, "#2a1e24"); };
const badge = (icon: (p: Pen) => void) => (p: Pen) => { p.ell(100, 100, 88, 88, "#ffffff", 9); icon(p); };
const iPlane = (p: Pen) => { p.poly([[40, 104], [160, 96], [168, 100], [160, 106], [40, 112]], "#2a6aa8", 4); p.poly([[96, 100], [70, 50], [86, 50], [124, 100]], "#2a6aa8", 4); p.poly([[96, 106], [70, 152], [86, 152], [124, 106]], "#2a6aa8", 4); p.poly([[40, 104], [32, 80], [46, 80], [58, 104]], "#2a6aa8", 4); };
const iBed = (p: Pen) => { p.poly([[40, 130], [160, 130], [160, 146], [40, 146]], "#8a5a3a", 4); p.poly([[40, 90], [52, 90], [52, 150], [40, 150]], "#8a5a3a", 4); p.poly([[56, 104], [160, 104], [160, 130], [56, 130]], "#3a7ac8", 4); p.ell(72, 96, 16, 10, "#ffffff", 4); };
const iBus = (p: Pen) => { p.poly([[44, 60], [156, 60], [156, 140], [44, 140]], "#e8a030", 5); p.poly([[54, 72], [146, 72], [146, 100], [54, 100]], "#2a3a5a", 0); p.ell(70, 146, 12, 12, "#2a2a2a", 0); p.ell(130, 146, 12, 12, "#2a2a2a", 0); };
const iPlate = (p: Pen) => { p.ell(100, 104, 52, 52, "#f4f2ec", 6); p.ell(100, 104, 34, 34, "#e8e4dc", 3); p.stroke([[34, 60], [34, 150]], 7, "#8a8a8a"); p.stroke([[166, 60], [166, 150]], 7, "#8a8a8a"); };
const bubble = (text: string) => (p: Pen) => { p.ell(180, 100, 160, 80, "#ffffff", 9); p.poly([[90, 160], [60, 220], [140, 170]], "#ffffff", 9); p.ell(180, 100, 150, 72, "#ffffff", 0); label(p, text, 180, 102, 70, INKC, "sans-serif", 260); };
const board = (hi: number) => (p: Pen) => {
  p.poly([[6, 6], [1094, 6], [1094, 654], [6, 654]], "#1e2430", 12); p.g.fillStyle = "#f8c830"; p.g.fillRect(20, 20, 1060, 100);
  label(p, "DEPARTURES", 550, 72, 70, "#1e2430", "sans-serif", 900);
  const rows: [string, string, string][] = [["CEBU", "JOHANNESBURG", "17 JUL"], ["DAVAO", "JOHANNESBURG", "22 JUL"], ["MANILA", "SINGAPORE", "17 JUL"], ["CEBU", "TOKYO", "18 JUL"]];
  rows.forEach(([a, b2, d], i) => { const y = 190 + i * 118, on = i === hi;
    if (on) { p.g.fillStyle = "#f8c830"; p.g.fillRect(20, y - 50, 1060, 100); }
    const c = on ? "#1e2430" : "#f4e8c8"; p.g.fillStyle = c; p.g.textAlign = "left"; p.g.textBaseline = "middle"; p.g.font = "bold 52px monospace";
    p.g.fillText(a, 40, y); p.g.fillText(b2, 300, y); p.g.textAlign = "right"; p.g.fillText(d, 1060, y); });
};
const priceBoard = (k: number) => (p: Pen) => {
  p.poly([[8, 8], [592, 8], [592, 772], [8, 772]], "#f8f0dc", 12); p.g.fillStyle = "#1e5a8a"; p.g.fillRect(20, 20, 560, 150);
  label(p, "WAKA WAKA 2027", 300, 70, 62, "#ffffff", "sans-serif", 520); label(p, "SOUTH AFRICA · 10 DAYS", 300, 135, 40, "#f8c830", "sans-serif", 520);
  label(p, "FROM", 300, 240, 50, "#3a3a46");
  if (k > 0) { p.g.save(); p.g.translate(300, 350); p.g.scale(k, k); label(p, "US$3,688", 0, 0, 120, "#c8323a", "sans-serif", 540); p.g.restore(); }
  else { p.poly([[90, 300], [510, 300], [510, 400], [90, 400]], "#f8c830", 6); label(p, "?", 300, 352, 90, "#1e2430"); }
  label(p, "PER PERSON", 300, 460, 54, "#1e2430"); p.stroke([[80, 520], [520, 520]], 4, "#c8b890");
  label(p, "for groups of 35 or more", 300, 580, 38, "#3a3a46", "sans-serif", 520);
  label(p, "Cebu: Jul 17 · Davao: Jul 22", 300, 650, 34, "#3a3a46", "sans-serif", 520);
  label(p, "BIYAHE TA BAI", 300, 728, 36, "#1e5a8a");
};
const notIncl = (k: number) => (p: Pen) => {
  p.poly([[8, 8], [492, 8], [492, 652], [8, 652]], "#fbf6ea", 10); p.g.fillStyle = "#c8323a"; p.g.fillRect(20, 20, 460, 100);
  label(p, "NOT INCLUDED", 250, 72, 58, "#ffffff", "sans-serif", 420);
  ["Visa", "Travel insurance", "Tips", "Airline taxes"].forEach((s, i) => { const y = 200 + i * 110;
    if (k > i) { p.g.fillStyle = "rgba(248,200,48,0.75)"; p.g.fillRect(40, y - 40, 420, 80); }
    p.ell(70, y, 18, 18, k > i ? "#c8323a" : "#ffffff", 5); if (k > i) p.stroke([[60, y - 10], [80, y + 10]], 5, "#ffffff");
    p.g.fillStyle = "#1e2430"; p.g.textAlign = "left"; p.g.textBaseline = "middle"; p.g.font = "bold 50px sans-serif"; p.g.fillText(s, 110, y + 2, 340); });
  label(p, "(paid separately)", 250, 620, 32, "#6a6a76");
};
const passport = (p: Pen) => { p.poly([[10, 10], [250, 10], [250, 350], [10, 350]], "#6a1a2a", 8); p.ell(130, 150, 60, 60, null, 5); p.ell(130, 150, 60, 60, "#7a2a3a", 0); p.ell(130, 150, 40, 40, null as unknown as string, 0);
  p.ell(130, 150, 58, 58, null, 6); label(p, "PASSPORT", 130, 280, 40, "#e8c870", "serif", 220); };
const seatChart = (k: number, blink: boolean) => (p: Pen) => {
  p.poly([[8, 8], [632, 8], [632, 472], [8, 472]], "#fbf6ea", 10); label(p, "SEATS", 320, 52, 54, "#1e2430");
  const n = 36, full = Math.round(k * n);
  for (let i = 0; i < n; i++) { const c = i % 9, r = Math.floor(i / 9), x = 60 + c * 60 + (c > 3 ? 30 : 0), y = 120 + r * 82;
    const taken = i < full, last = !taken && blink; p.poly([[x, y], [x + 44, y], [x + 44, y + 52], [x, y + 52]], taken ? "#c8323a" : last ? "#f8c830" : "#6ac86a", 5); p.stroke([[x + 4, y + 20], [x + 40, y + 20]], 4, "#ffffff"); }
};
const meatChunk = (p: Pen) => { p.ell(60, 50, 50, 36, "#8a3a1e", 6); p.ell(44, 40, 16, 10, "#b8603a", 0); };
const spark = (p: Pen) => { p.ell(30, 30, 12, 12, "#ffd060", 0); p.ell(30, 30, 6, 6, "#fff8d0", 0); };

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  TINT = s.light === "golden" ? "#ff9a4a" : s.light === "night" ? "#3a4a8a" : "#ffffff"; TK = s.light === "golden" ? 0.16 : s.light === "night" ? 0.3 : 0;
  const LK = s.light;
  const P = (g: Fig) => put(cam, out, t, g);
  const veh = (kind: Kind, color: string, a: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: a[0], y: a[1], z: a[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, a: V3, dx: number, dz: number, expr: Expr, rate = 1.6, mode: "march" | "stroll" = "stroll", scale = 1) => {
    const [x, y, z] = a, v = viewOf(cam, x, z, dx, dz);
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, scale));
    else P({ i, o, key, at: a, fo: { mode, phase: q(((t * rate + hh(i, 3)) % 1), 24), expr }, blob: false, scale });
    blob(out, x, y, z, scale);
  };
  const profile = (i: number, o: Outfit, key: string, a: V3, dx: number, dz: number, expr: Expr) => {
    const [x, y, z] = a, v = viewOf(cam, x, z, dx, dz);
    out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "stand", expr, blink: lidAt(t, i) }, 1));
    blob(out, x, y, z, 1);
  };
  const near = (a: V3, up: number, side: number, fwd = 0.08): V3 => {
    const dx = cam.pos.x - a[0], dz = cam.pos.z - a[2], n = Math.hypot(dx, dz) || 1;
    return [a[0] + (dx / n) * fwd + cam.right.x * side, a[1] + up, a[2] + (dz / n) * fwd + cam.right.z * side];
  };
  /** screen direction of a world heading: +1 = to screen right */
  const dirS = (dx: number, dz: number) => (dx * cam.right.x + dz * cam.right.z >= 0 ? 1 : -1);
  /** an animal card standing on the ground at a, heading (dx, dz); w = card width, ar = height / width, foot = feet line from the card bottom */
  const animal = (key: string, cw: number, ch: number, draw: (p: Pen) => void, a: V3, w: number, dx: number, dz: number, foot = 0.06, shadow = 1) => {
    const hgt = w * ch / cw; card(out, `${key}${(draw as { tag?: string }).tag ?? ""}|${LK}`, cw, ch, draw, [a[0], a[1] + hgt * (0.5 - foot), a[2]], w * dirS(dx, dz), hgt);
    if (shadow) blob(out, a[0], a[1], a[2], shadow);
  };
  const flagAt = (a: V3, side = 0.42, up = 1.55, k = 1) => card(out, "flag", 220, 310, flagPH, near(a, up, side, 0.12), 0.42 * k, 0.6 * k, { rot: -0.08 + 0.05 * Math.sin(t * 5) });
  const puff = (key: string, a: V3, age: number, life: number, size: number) => { if (age > 0 && age < life) { const k = age / life; card(out, `${key}${Math.round(k * 8)}`, 300, 300, (p) => fxPuff(p, k), [a[0], a[1] + 0.3 + 0.5 * k, a[2]], size * (0.6 + 0.8 * k), size * (0.6 + 0.8 * k), { soft: true }); } };
  /** dust kicked up behind a vehicle moving along +x at x */
  const dust = (x: number, y: number, z: number, n = 4, dir = 1) => { for (let k = 0; k < n; k++) { const age = (t * 2.2 + k / n) % 1; puff(`dst${k}`, [x - dir * (2.4 + 3 * age), y, z + 0.6 * Math.sin(k * 2.1)], age, 1, 1.6); } };
  /** the open safari jeep along +x at (x, z), with riders: [outfit, key, expr, opts] */
  type Rider = { o: Outfit; key: string; i: number; expr: Expr; fo?: Partial<FrontOpts>; flag?: boolean };
  const jeep = (base: (x: number, y: number, z: number) => V3, x: number, z: number, yaw: number, riders: Rider[], bounce = 0) => {
    const by = bounce * 0.04 * Math.sin(t * 17);
    veh("jeep", "#5a6a3a", base(x, by, z), yaw, { roll: bounce * 0.012 * Math.sin(t * 11) });
    const spots: [number, number, number][] = [[0.42, 0.62, 0.1], [-0.42, 0.62, 0.1], [0.42, 0.78, -0.95], [-0.42, 0.78, -0.95], [0.42, 0.94, -2.0], [-0.42, 0.94, -2.0]];
    riders.forEach((r, k) => { const [lx, ly, lz] = spots[k], c = Math.cos(yaw), sn = Math.sin(yaw); const a = base(x + lx * c + lz * sn, ly + by, z - lx * sn + lz * c);
      P({ i: r.i, o: r.o, key: r.key, at: a, blob: false, scale: 0.92, fo: { mode: "stand", expr: r.expr, ...r.fo } }); if (r.flag) flagAt(a, 0.36, 1.5); });
  };
  const cheer = (k: number, rate = 2.2): Partial<FrontOpts> => ({ mode: "dance", phase: q((t * rate + k * 0.27) % 1, 12), wave: 1 } as Partial<FrontOpts>);
  const K = (x: number, y: number, z: number) => at([0, 0, 0], KOP, x, y, z);
  const El = (x: number, y: number, z: number) => Sv(ELE[0] + x, y, ELE[2] + z);

  switch (id) {
    case 1: {
      // hook: the jeep tears along the road into the low sun, the escort standing up with the flag; dust; a giraffe and an elephant beyond
      const x = jeep1X(t);
      jeep(Sv, x, 0, Math.PI / 2, [
        { o: ESC, key: "esc", i: 1, expr: ex<Expr>(t, [0, "grin"], [1.2, "laugh"]), fo: { prop: "point" }, flag: true },
        { o: TOUR[1], key: "t1", i: 2, expr: "laugh", fo: { wave: q(Math.sin(t * 9), 4) } },
        { o: TOUR[0], key: "t0", i: 3, expr: "grin", fo: { prop: "phoneUp" } },
        { o: TOUR[3], key: "t3", i: 4, expr: "laugh", fo: cheer(1) },
      ], 1);
      dust(x, 0, 0.4, 5);
      animal("gir", 500, 820, giraffeT((t * 0.5) % 1), Sv(x + 18, 0, 26), 3.4, 1, 0, 0.03, 0);
      animal("ele", 700, 600, elephantT((t * 0.4) % 1), Sv(x + 4, 0, 30), 5.5, -1, 0, 0.05, 0);
      for (let k = 0; k < 5; k++) card(out, `bd${Math.round((t * 3 + k * 0.3) % 1 * 6)}`, 120, 100, bird((t * 3 + k * 0.3) % 1), Sv(x + 10 + 2 * k + 3 * t, 9 + (k % 2), 20 + k), 0.5, 0.42);
      break;
    }
    case 2: {
      // the lion on the kopje: it lifts its head and roars on "adventure"; then the wide savanna, giraffes on the skyline
      const r = clamp01((t - T_ADV + 0.45) / 0.25) * (1 - clamp01((t - T_ADV - 1.0) / 0.4));
      animal("lion", 600, 440, lionT(0, q(r, 6)), Sv(...K(0, 3.55, 0.2)), 2.4, -1, 0.15, 0.05, 1.2);
      if (r > 0.5) for (let k = 0; k < 3; k++) { const a = (t - T_ADV + 0.2) * 1.6 - k * 0.3; if (a > 0 && a < 1) card(out, `rw${Math.round(a * 8)}`, 500, 500, (p) => fxBurst(p, a, "#fff3c0", 12, 120, 240, false), Sv(...K(-1.2, 4.3, 0.1)), 1.6 + a, 1.6 + a, { soft: true }); }
      for (let k = 0; k < 3; k++) animal("gir", 500, 820, giraffeT((t * 0.45 + k * 0.3) % 1), Sv(...K(-26 + 8 * k + 0.5 * t, 0, 46 + 5 * k)), 3.4, 1, 0, 0.03, 0);
      animal("ele", 700, 600, elephantT((t * 0.35) % 1), Sv(...K(20, 0, 40)), 5.5, -1, 0, 0.05, 0);
      for (let k = 0; k < 6; k++) card(out, `bd${Math.round((t * 3 + k * 0.3) % 1 * 6)}`, 120, 100, bird((t * 3 + k * 0.3) % 1), Sv(...K(-10 + 2.4 * k + 2 * t, 11 + (k % 3), 30)), 0.6, 0.5);
      break;
    }
    case 3: {
      // the airport: travellers with suitcases at the departures board; Cebu then Davao lights up
      const hi = t < T_CEBU - 0.1 ? -1 : t < T_DAVAO - 0.1 ? 0 : 1;
      card(out, `brd${hi}`, 1100, 660, board(hi), Ai(-2.9, 3.3, 9.88), 3.8, 2.28, { yaw: Math.PI });
      veh("plane", "#7a1e3a", Ai(24, 0, -14), 0.35);
      const e: V3 = Ai(-1.55, 0, 6.6);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_CEBU, "grin"], [T_DAVAO, "laugh"]), { prop: "point", headTilt: 0.05 }) });
      flagAt(e, -0.32, 1.6, 0.9);
      const t0: V3 = Ai(-4.4, 0, 6.1), t1: V3 = Ai(-5.5, 0, 7.0);
      P({ i: 2, o: TOUR[0], key: "t0", at: t0, fo: stand(ex<Expr>(t, [0, "smile"], [T_CEBU + 0.2, "grin"]), { prop: "phoneUp" }) });
      card(out, "case0", 160, 250, suitcase("#c8323a"), near(t0, 0.32, 0.36, 0.1), 0.36, 0.56);
      P({ i: 3, o: TOUR[2], key: "t2", at: t1, fo: stand(ex<Expr>(t, [0, "neutral"], [T_DAVAO, "laugh"]), { wave: q(Math.sin(t * 7), 4) }) });
      card(out, "case1", 160, 250, suitcase("#2a7ac8"), near(t1, 0.32, -0.36, 0.1), 0.36, 0.56);
      for (let k = 0; k < 6; k++) walker(20 + k, TOUR[(k + 3) % 7], `t${(k + 3) % 7}`, Ai(-20 + ((t * 1.3 + k * 6) % 36), 0.2, 4.2 + 0.7 * (k % 2)), 1, 0, "smile", 1.4);
      break;
    }
    case 4: {
      // low on the runway: the airliner thunders past and lifts off
      const [x, y, pitch] = planeRun(t);
      veh("plane", "#7a1e3a", Ai(x, y, -40), Math.PI / 2, { pitch });
      if (y < 0.5) for (let k = 0; k < 4; k++) puff(`jb${k}`, Ai(x - 6 - k * 3, 0, -40 + (k % 2 ? 6.5 : -6.5)), (t * 3 + k / 4) % 1, 1, 3);
      if (t > T_QATAR - 0.3 && t < T_QATAR + 0.6) card(out, "ml", 300, 200, motionL, Ai(x - 8, y + 3, -38), 6, 3.2);
      for (let k = 0; k < 6; k++) card(out, `bd${Math.round((t * 3 + k * 0.3) % 1 * 6)}`, 120, 100, bird((t * 3 + k * 0.3) % 1), Ai(20 - 4 * t + 2 * k, 14 + (k % 3), -60), 0.8, 0.7);
      break;
    }
    case 5: {
      // above the clouds, then down over the Johannesburg skyline
      const p = planeJob(t);
      veh("plane", "#7a1e3a", p, Math.PI / 2, { roll: 0.12, pitch: 0.05 });
      for (let k = 0; k < 5; k++) card(out, `bd${Math.round(((t * 3 + k * 0.3) % 1) * 6)}`, 120, 100, bird((t * 3 + k * 0.3) % 1), [p[0] + 10 + 2.5 * k, p[1] - 6 + k * 0.6, p[2] + 8 + 1.5 * k], 1.1, 0.95);
      break;
    }
    case 6: {
      // the square: the group strides past the statue; the escort leads with the flag
      const x = walkX(t);
      const e: V3 = Jb(x + 1.4, 0, 1.6);
      walker(1, ESC, "esc", e, 1, 0, ex<Expr>(t, [0, "grin"], [T_MANDELA, "laugh"]), 1.7);
      flagAt(e, 0.0, 1.75, 1.0);
      walker(2, TOUR[0], "t0", Jb(x + 0.1, 0, 2.1), 1, 0, "grin", 1.7);
      walker(3, TOUR[1], "t1", Jb(x - 1.0, 0, 1.4), 1, 0, "laugh", 1.7);
      walker(4, TOUR[4], "t4", Jb(x - 2.2, 0, 2.3), 1, 0, "smile", 1.7);
      walker(5, TOUR[6], "t6", Jb(x - 1.6, 0, 0.6), 1, 0, "grin", 2.0, "stroll", 0.85);
      for (let k = 0; k < 5; k++) P({ i: 30 + k, o: TOUR[(k + 2) % 7], key: `t${(k + 2) % 7}`, at: Jb(-12 + 6 * k, 0, 15 + (k % 2) * 2), fo: stand(k % 2 ? "smile" : "grin", { prop: k % 2 ? "phoneUp" : null }) });
      for (let k = 0; k < 6; k++) { const a = (t * 0.7 + k / 6) % 1; card(out, `bd${Math.round(((t * 3 + k * 0.3) % 1) * 6)}`, 120, 100, bird((t * 3 + k * 0.3) % 1), Jb(-6 + 3 * k + 10 * a, 7.5 + 3 * a, 6 + k), 0.4, 0.34); }
      break;
    }
    case 7: {
      // night at the fire pit: meat on the swords around the flames, then the table where the waiter carves
      const C = (x: number, y: number, z: number) => Jb(CRN[0] + x, y, CRN[2] + z);
      const k = (t * 1.3) % 1;
      card(out, `flm${Math.round(k * 10)}`, 300, 400, flame(Math.round(k * 10) / 10), C(0, 0.95, 0), 1.6, 2.1);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; card(out, "skw", 80, 400, skewer, C(Math.cos(a) * 1.25, 0.95, Math.sin(a) * 1.25), 0.22, 1.1, { rot: -Math.cos(a) * 0.25 }); }
      for (let i = 0; i < 10; i++) { const a = (t * 0.8 + i / 10) % 1; card(out, "spk", 60, 60, spark, C(Math.sin(i * 2.3) * 0.6 + 0.2 * a, 1.2 + 2.6 * a, Math.cos(i * 1.7) * 0.4), 0.06 * (1 - a) + 0.02, 0.06 * (1 - a) + 0.02); }
      const tz = 1.5;
      const e: V3 = C(3.3, 0.3, tz + 0.75);
      P({ i: 1, o: ESC, key: "esc", at: e, blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "grin"], [T_BEAST, "laugh"], [T_BEAST + 1.0, "lick"]), prop: "point" } });
      P({ i: 2, o: TOUR[2], key: "t2", at: C(2.2, 0.3, tz + 0.8), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile"], [T_BEAST + 0.2, "laugh"]) } });
      P({ i: 3, o: TOUR[3], key: "t3", at: C(4.4, 0.3, tz + 0.8), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "grin"], [T_CARNI, "laugh"]), prop: "cup" } });
      const w: V3 = C(4.9, 0, tz - 0.5);
      P({ i: 4, o: WAITER, key: "wt", at: w, fo: stand(ex<Expr>(t, [0, "smile"], [T_BEAST, "grin"]), { prop: "point", tilt: -0.08 }) });
      card(out, "skw", 80, 400, skewer, near(w, 1.3, -0.5, 0.2), 0.24, 1.2, { rot: 0.6 });
      const n = t > T_BEAST ? 3 : t > T_DIG + 0.4 ? 2 : 1;
      for (let i = 0; i < n; i++) card(out, "plate", 220, 140, plateMeat, C(2.3 + 1.0 * i, 0.81, tz - 0.05), 0.42, 0.27, { flat: true, rot: Math.PI });
      if (t > T_BEAST - 0.2 && t < T_BEAST + 0.4) { const a = (t - T_BEAST + 0.2) / 0.6; card(out, "chunk", 120, 100, meatChunk, C(4.1 - 0.8 * a, 1.5 - 0.6 * a * a, tz - 0.2), 0.12, 0.1, { rot: a * 5 }); }
      if (t > T_CARNI && t < T_CARNI + 0.6) card(out, "stz", 420, 220, (p) => fxStars(p, (t - T_CARNI) / 0.6), near(e, 1.35, 0, 0.3), 0.9, 0.47);
      break;
    }
    case 8: {
      // walking with lions: the ranger leads, two lions pad along on the near side
      const x = lwX(t);
      const L = (xx: number, y: number, z: number) => Sv(LW[0] + xx, y, LW[2] + z);
      walker(5, RANGER, "rg", L(x + 1.6, 0, 0.5), 1, 0, ex<Expr>(t, [0, "smile"], [T_LIONS, "grin"]), 1.5);
      walker(1, ESC, "esc", L(x + 0.4, 0, 0.9), 1, 0, ex<Expr>(t, [0, "nervous"], [T_LIONS + 0.3, "grin"]), 1.5);
      walker(2, TOUR[1], "t1", L(x - 0.7, 0, 1.1), 1, 0, ex<Expr>(t, [0, "shock"], [T_LIONS + 0.8, "laugh"]), 1.5);
      walker(3, TOUR[4], "t4", L(x - 1.8, 0, 0.7), 1, 0, "grin", 1.5);
      flagAt(L(x + 0.4, 0, 0.9), 0.1, 1.8, 0.9);
      animal("lion", 600, 440, lionT((t * 1.1) % 1, 0), L(x + 0.9, 0, -0.9), 2.1, 1, 0, 0.05, 1.1);
      animal("lion", 600, 440, lionT((t * 1.1 + 0.4) % 1, 0), L(x - 1.3, 0, -1.3), 2.0, 1, 0, 0.05, 1.1);
      break;
    }
    case 9: {
      // Lesedi: dancers stamp in a row, drummers pound djembes, the group claps; dust at every stamp
      const V = (xx: number, y: number, z: number) => Sv(VIL[0] + xx, y, VIL[2] + z);
      const beat = 2.0;
      for (let k = 0; k < 4; k++) { const a: V3 = V(-1.8 + 1.2 * k, 0, 1.6 + 0.2 * (k % 2)); const ph = (t * beat / 2 + k * 0.25) % 1;
        P({ i: 40 + k, o: DANCER(k), key: `dn${k}`, at: a, fo: { mode: "dance", phase: q(ph, 12), expr: t > T_RHYTHM ? "laugh" : "grin", lift: 1.2, wave: 0.6 + 0.4 * Math.sin(t * 3 + k) } as FrontOpts });
        puff(`dd${k}`, [a[0], a[1] - 0.15, a[2] - 0.1], ((t * beat + k * 0.5) % 1) * 0.9, 0.6, 0.5); }
      for (const [k, xx] of [[0, -3.7], [1, 3.6]] as const) { const a: V3 = V(xx, 0, 0.8);
        P({ i: 50 + k, o: DRUMMER, key: "drm", at: a, blob: false, fo: { mode: "sit", expr: "laugh", prop: (t * 4 + k * 0.5) % 1 < 0.5 ? "point" : null } });
        card(out, "djm", 220, 300, djembe, near(a, 0.38, 0.02, 0.35), 0.5, 0.68); }
      const fk = (t * 1.4) % 1; card(out, `flm${Math.round(fk * 10)}`, 300, 400, flame(Math.round(fk * 10) / 10), V(0, 1.0, 3.6), 1.5, 2.0);
      P({ i: 1, o: ESC, key: "esc", at: V(-4.6, 0, -1.9), fo: stand(ex<Expr>(t, [0, "grin"], [T_DANCE, "laugh"]), { prop: "phoneUp" }) });
      P({ i: 2, o: TOUR[0], key: "t0", at: V(4.4, 0, -1.6), fo: stand("laugh", cheer(2, 2.0)) });
      P({ i: 3, o: TOUR[5], key: "t5", at: V(5.6, 0, -0.6), fo: stand("grin", { wave: q(Math.sin(t * 8), 4) }) });
      break;
    }
    case 10: {
      // the jeep bursts out of the tall grass at the lens
      const x = jeep10X(t);
      jeep(Sv, x, 0, Math.PI / 2, [
        { o: ESC, key: "esc", i: 1, expr: ex<Expr>(t, [0, "grin"], [T_SAFARI, "laugh"]), fo: cheer(0, 2.6), flag: true },
        { o: TOUR[3], key: "t3", i: 2, expr: "laugh", fo: cheer(1, 2.6) },
        { o: TOUR[0], key: "t0", i: 3, expr: "shock", fo: { prop: "phoneUp" } },
        { o: TOUR[6], key: "t6", i: 4, expr: "laugh", fo: cheer(2, 2.6) },
      ], 1);
      dust(x, 0, 0.3, 5);
      if (t > T_SAFARI - 0.4) for (let k = 0; k < 10; k++) { const a = (t - T_SAFARI + 0.4) * 1.4 - k * 0.04; if (a > 0 && a < 1) card(out, "tuft", 140, 200, grassTuft, Sv(-12.5 + 2.5 * a * Math.cos(k), 0.6 + 2.2 * a - 2.4 * a * a, (k % 2 ? 1 : -1) * (0.8 + 2.4 * a)), 0.5, 0.7, { rot: a * 4 * (k % 2 ? 1 : -1) }); }
      if (t > T_SAFARI - 0.1 && t < T_SAFARI + 0.5) card(out, "ml", 300, 200, motionL, Sv(x + 2.4, 1.4, -0.6), 2.4, 1.4);
      break;
    }
    case 11: {
      // dusk at the lodge: drinks on the deck, lamps on, a giraffe strolls past behind
      const Lo = (xx: number, y: number, z: number) => Sv(LODGE[0] + xx, y, LODGE[2] + z);
      const a: V3 = Lo(-2.2, 0.6, -3.6), b: V3 = Lo(-1.2, 0.6, -3.4);
      P({ i: 2, o: TOUR[0], key: "t0", at: a, fo: stand(ex<Expr>(t, [0, "smile"], [T_LUX, "grin"]), { prop: "cup" }) }); card(out, `wg|${LK}`, 100, 190, wineGlass("#8a1e3a"), near(a, 1.38, 0.36, 0.15), 0.1, 0.19);
      P({ i: 3, o: TOUR[3], key: "t3", at: b, fo: stand("laugh", { prop: "cup" }) }); card(out, `wg|${LK}`, 100, 190, wineGlass("#8a1e3a"), near(b, 1.38, 0.36, 0.15), 0.1, 0.19);
      P({ i: 1, o: ESC, key: "esc", at: Lo(2.2, 0.6, -3.5), fo: stand(ex<Expr>(t, [0, "grin"], [T_LUX + 0.6, "proud"]), { wave: q(Math.sin(t * 6), 4) }) });
      animal("gir", 500, 820, giraffeT((t * 0.4) % 1), Lo(-18 + 1.2 * (t - 31.67), 0, 14), 3.4, 1, 0, 0.03, 0);
      break;
    }
    case 12: {
      // the crater from above, the game drive below; herds dot the grass
      const x = jeep12X(t);
      jeep(Sv, x, 0, Math.PI / 2, [
        { o: RANGER, key: "rg", i: 5, expr: "smile", fo: { prop: "point" } },
        { o: ESC, key: "esc", i: 1, expr: ex<Expr>(t, [0, "grin"], [T_TWO4, "laugh"]), fo: { prop: "phoneUp" }, flag: true },
        { o: TOUR[1], key: "t1", i: 2, expr: "grin" },
        { o: TOUR[4], key: "t4", i: 3, expr: "laugh", fo: cheer(1) },
      ], 1);
      dust(x, 0, 0.3, 4);
      for (let k = 0; k < 6; k++) animal("zeb", 600, 460, zebraT((t * 0.8 + k * 0.2) % 1), Sv(40 + 4 * k + 0.6 * t, 0, -24 - 3 * (k % 3)), 2.3, 1, 0, 0.04, 0.9);
      for (let k = 0; k < 3; k++) animal("ele", 700, 600, elephantT((t * 0.4 + k * 0.3) % 1), Sv(-30 + 7 * k, 0, 30 + 4 * k), 5.2, -1, 0, 0.05, 2);
      break;
    }
    case 13: {
      // elephants cross right in front of the parked jeep; zebras canter behind; phones up
      jeep(Sv, ELE[0], ELE[2], Math.PI / 2, [
        { o: RANGER, key: "rg", i: 5, expr: "smile", fo: { prop: "point" } },
        { o: ESC, key: "esc", i: 1, expr: ex<Expr>(t, [0, "shock"], [T_ELE + 0.5, "laugh"]), fo: { prop: "phoneUp" } },
        { o: TOUR[0], key: "t0", i: 2, expr: ex<Expr>(t, [0, "shock"], [T_ZEB, "grin"]), fo: { prop: "phoneUp" } },
        { o: TOUR[2], key: "t2", i: 3, expr: "laugh", fo: { prop: "phoneUp" } },
        { o: TOUR[6], key: "t6", i: 4, expr: "shock", fo: { prop: "point" } },
      ]);
      animal("ele", 700, 600, elephantT((t * 0.45) % 1), El(5.5 - 1.3 * (t - 38.33), 0, 5.2), 5.0, -1, 0, 0.05, 2.4);
      animal("ele", 700, 600, elephantT((t * 0.55 + 0.4) % 1), El(9.4 - 1.3 * (t - 38.33), 0, 5.8), 2.8, -1, 0, 0.05, 1.4);
      for (let k = 0; k < 4; k++) { const zx = -2 + 3.4 * (t - T_ZEB + 0.6) - 2.6 * k; animal("zeb", 600, 460, zebraT((t * 1.6 + k * 0.25) % 1), El(zx, 0, -7 - 1.4 * (k % 2)), 2.3, 1, 0, 0.04, 0.9); }
      for (let k = 0; k < 2; k++) { const ft = T_ELE + 0.6 + 0.7 * k; if (t > ft && t < ft + 0.18) card(out, "fl", 300, 300, flashStar, El(-0.4 + 0.8 * k, 2.4, 0.6), 0.4, 0.4); }
      break;
    }
    case 14: {
      // low close: a lion steps out of the grass; it turns and roars; the jeep goes silent
      const lx = Math.min(-2.4, -4.2 + 1.2 * (t - 40.9));
      const r = clamp01((t - T_LTWO + 0.1) / 0.2) * (1 - clamp01((t - T_LTWO - 0.6) / 0.3));
      animal("lion", 600, 440, lionT(lx < -2.41 ? (t * 1.2) % 1 : 0, q(r, 6)), El(lx, 0, 5.2), 2.4, 1, 0, 0.05, 1.2);
      for (let k = 0; k < 6; k++) card(out, `gt|${LK}`, 140, 200, grassTuft, El(-3.6 + 1.1 * k, 0.45, 6.4 + 0.4 * (k % 2)), 0.8, 1.1, { soft: false });
      jeep(Sv, ELE[0], ELE[2], Math.PI / 2, [
        { o: RANGER, key: "rg", i: 5, expr: "stern", fo: { prop: "point" } },
        { o: ESC, key: "esc", i: 1, expr: ex<Expr>(t, [0, "shock"], [T_LTWO + 0.4, "grin"]) },
        { o: TOUR[0], key: "t0", i: 2, expr: "shock", fo: { prop: "phoneUp" } },
        { o: TOUR[2], key: "t2", i: 3, expr: "shock" },
      ]);
      break;
    }
    case 15: {
      // over the sea toward Table Mountain
      const p = planeCape(t);
      veh("plane", "#7a1e3a", p, 0, { roll: -0.1, pitch: 0.06 });
      for (let k = 0; k < 4; k++) { const cz = ((k * 21 - t * 34) % 84 + 84) % 84; card(out, `cl${k}`, 600, 300, (pp) => fxCloud(pp, k), [p[0] - 14 + 9 * k, p[1] - 6 - 3 * k, p[2] - 20 + cz], 24, 12, { soft: true }); }
      for (let k = 0; k < 5; k++) card(out, `bd${Math.round(((t * 3 + k * 0.3) % 1) * 6)}`, 120, 100, bird((t * 3 + k * 0.3) % 1), Cp(-20 + 3 * k, 30 + k, -80 + 10 * t), 0.9, 0.75);
      break;
    }
    case 16: {
      // the cable car climbs, turning slowly; the escort and a tourist at the glass
      const c = cabPos(t);
      veh("cable", "#c8323a", c, Math.atan2(CAB1[0] - CAB0[0], CAB1[2] - CAB0[2]));
      // inside, on the camera side of the glass: the escort points up at the mountain, a tourist films, another grabs the rail
      P({ i: 1, o: ESC, key: "esc", at: [c[0] - 0.75, c[1] - 0.9, c[2] - 0.55], blob: false, scale: 0.82, fo: stand(ex<Expr>(t, [0, "grin"], [T_TABLE, "laugh"]), { prop: "point" }) });
      P({ i: 2, o: TOUR[4], key: "t4", at: [c[0] + 0.55, c[1] - 0.9, c[2] - 0.8], blob: false, scale: 0.8, fo: stand(ex<Expr>(t, [0, "shock"], [T_TABLE - 0.3, "laugh"]), { prop: "phoneUp" }) });
      P({ i: 3, o: TOUR[1], key: "t1", at: [c[0] - 0.05, c[1] - 0.9, c[2] + 0.5], blob: false, scale: 0.78, fo: stand(ex<Expr>(t, [0, "shock"], [T_CABLE + 0.5, "grin"]), {}) });
      for (let k = 0; k < 4; k++) card(out, `bd${Math.round(((t * 2.5 + k * 0.27) % 1) * 6)}`, 120, 100, bird((t * 2.5 + k * 0.27) % 1), [c[0] - 6 + 3 * k, c[1] + 5 + k * 0.8, c[2] + 14 - 6 * t % 6], 0.8, 0.66);
      break;
    }
    case 17: {
      // golden hour at Groot Constantia: three glasses up, clink
      const C = (xx: number, y: number, z: number) => Cp(CN[0] + xx, y, CN[2] + z);
      const up = t > T_TASTE - 0.2;
      const ppl: [Outfit, string, number, V3][] = [[TOUR[0], "t0", 2, C(-0.85, 0, -0.3)], [ESC, "esc", 1, C(0.15, 0, 0.1)], [TOUR[3], "t3", 3, C(1.15, 0, -0.4)]];
      ppl.forEach(([o, key, i, a], k) => { P({ i, o, key, at: a, fo: stand(ex<Expr>(t, [0, "smile"], [T_TASTE + 0.1 * k, "laugh"]), up ? { prop: null, wave: 1 } : { prop: "cup" }) });
        card(out, `wg|${LK}`, 100, 190, wineGlass(k === 1 ? "#f0d870" : "#8a1e3a"), near(a, up ? 1.78 : 1.38, (up ? 0.3 : 0.36) - (up ? 0.12 * (k - 1) : 0), 0.18), up ? 0.19 : 0.13, up ? 0.36 : 0.25, { rot: up ? -0.2 * (k - 1) : 0 }); });
      if (t > T_TASTE + 0.05 && t < T_TASTE + 0.6) card(out, "clk", 420, 220, (p) => fxStars(p, (t - T_TASTE) / 0.55), near(ppl[1][3], 2.2, 0.3, 0.3), 0.8, 0.42);
      break;
    }
    case 18: {
      // the helicopter sweeps over the city toward the mountain
      const p = heliPos(t);
      veh("heli", "#d8342c", p, Math.atan2(13, 6), { pitch: 0.12, roll: -0.08 });
      for (let k = 0; k < 5; k++) card(out, `bd${Math.round(((t * 3 + k * 0.3) % 1) * 6)}`, 120, 100, bird((t * 3 + k * 0.3) % 1), [p[0] + 14 + 2 * k, p[1] - 3, p[2] + 20], 0.8, 0.7);
      break;
    }
    case 19: {
      // Boulders Beach: penguins waddle on the sand; the escort crouches and waves hi
      const B = (xx: number, y: number, z: number) => Cp(BB[0] + xx, y, BB[2] + z);
      const pg: [number, number, number][] = [[0.6, -0.3, 0.55], [-0.3, 0.2, 0.62], [-1.2, -0.5, 0.5], [-2.0, 0.8, 0.6], [-2.8, -0.1, 0.55], [-0.9, 1.4, 0.5], [-3.6, 1.0, 0.58]];
      pg.forEach(([xx, z, sz], k) => { const ph = (t * 1.6 + k * 0.3) % 1, wx = xx + 0.18 * (t - 51.2) * (k % 2 ? 1 : -0.5);
        card(out, `pg${Math.round(ph * 6)}`, 200, 300, penguin(Math.round(ph * 6) / 6), B(wx, sz * 0.5, z), sz * 0.66, sz, { rot: 0.12 * Math.sin(ph * 6.28) }); blob(out, ...B(wx, 0.03, z), 0.5); });
      const e: V3 = B(-1.7, 0, 2.6);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_HI, "laugh"], [T_PENG + 0.6, "grin"]), { wave: q(Math.sin(t * 9), 4), headTilt: -0.08 }) });
      P({ i: 2, o: TOUR[2], key: "t2", at: B(-3.4, 0, 3.4), fo: stand(ex<Expr>(t, [0, "grin"], [T_PENG, "laugh"]), { prop: "phoneUp" }) });
      break;
    }
    case 20: {
      // the Cape of Good Hope: the group poses either side of the sign; waves burst on the rocks below
      const C = (xx: number, y: number, z: number) => Cp(CG[0] + xx, y, CG[2] + z);
      const top = CG_TOP;
      P({ i: 1, o: ESC, key: "esc", at: C(-3.0, top, -3.0), fo: stand(ex<Expr>(t, [0, "grin"], [T_HOPE, "proud"]), { prop: "point" }) }); flagAt(C(-3.0, top, -3.0), 0.38, 1.55);
      P({ i: 2, o: TOUR[1], key: "t1", at: C(-1.9, top, -3.7), fo: stand("laugh", cheer(1, 1.6)) });
      P({ i: 3, o: TOUR[4], key: "t4", at: C(1.7, top, -2.5), fo: stand(ex<Expr>(t, [0, "smile"], [T_HOPE, "laugh"]), { prop: "phoneUp" }) });
      P({ i: 4, o: TOUR[5], key: "t5", at: C(2.5, top, -2.9), fo: stand("grin", { wave: q(Math.sin(t * 7), 4) }) });
      for (let k = 0; k < 4; k++) { const a = ((t * 0.7 + k * 0.25) % 1); card(out, `spl${Math.round(a * 10)}`, 800, 800, (p) => fxSplash(p, a), C(-16 + 9 * k, 1.5, -15 - (k % 2) * 3), 8, 8, { soft: true }); }
      for (let k = 0; k < 4; k++) card(out, `bd${Math.round(((t * 3 + k * 0.3) % 1) * 6)}`, 120, 100, bird((t * 3 + k * 0.3) % 1), C(-8 + 3 * k + 2 * t - 107, top + 6 + k, -10), 0.7, 0.6);
      break;
    }
    case 21: {
      // the boat bounces out to Seal Island; seals pile on the rock and bark
      const S = (xx: number, y: number, z: number) => Cp(SI[0] + xx, y, SI[2] + z);
      const bob = 0.25 * Math.sin(t * 3.2);
      veh("boat", "#2a6aa8", S(0, -0.4 + bob, 0), Math.PI + 0.35, { pitch: 0.06 * Math.sin(t * 3.2 + 1), roll: 0.05 * Math.sin(t * 2.3) });
      P({ i: 1, o: ESC, key: "esc", at: S(0.4, 0.5 + bob, -2.2), blob: false, fo: stand(ex<Expr>(t, [0, "grin"], [T_SEAL, "laugh"]), { prop: "point" }) });
      P({ i: 2, o: TOUR[0], key: "t0", at: S(-0.7, 0.5 + bob, -3.0), blob: false, fo: stand("laugh", { prop: "phoneUp" }) });
      P({ i: 3, o: TOUR[3], key: "t3", at: S(-0.1, 0.5 + bob, -4.1), blob: false, fo: stand("grin", { wave: q(Math.sin(t * 7), 4) }) });
      for (let k = 0; k < 9; k++) card(out, `sl${k % 2}|${LK}`, 320, 200, seal(k), S(-7 + 1.9 * k + 0.3 * Math.sin(k), 1.55 + 0.1 * (k % 3), -12 + 1.5 * Math.cos(k * 1.3)), 2.3 * (k % 3 ? 1 : -1), 1.45);
      for (let k = 0; k < 3; k++) { const a = ((t * 1.2 + k / 3) % 1); card(out, `spb${Math.round(a * 10)}`, 800, 800, (p) => fxSplash(p, a), S(-1.6 - 1.2 * k, -0.2, -5.5 + 1.0 * k), 2.4, 2.4, { soft: true }); }
      break;
    }
    case 22: {
      // the tour bus at the hotel: the escort ticks off flights, hotels, tours and most meals; the group boards
      const H = (xx: number, y: number, z: number) => Cp(HT[0] + xx, y, HT[2] + z);
      veh("bus", "#1e5a8a", H(0, 0, 0), Math.PI / 2);
      const e: V3 = H(3.0, 0, -3.2);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_FLIGHTS, "grin"], [T_MEALS, "proud"]), { prop: "paperUp" }) });
      const icons: [number, (p: Pen) => void, string][] = [[T_FLIGHTS, iPlane, "ip"], [T_HOTELS, iBed, "ib"], [T_TOURS, iBus, "iu"], [T_MEALS, iPlate, "im"]];
      icons.forEach(([t0, ic, key], k) => { const s2 = pop(t, t0 - 0.05); if (s2 > 0) card(out, key, 200, 200, badge(ic), near(e, 2.75, -1.1 + 0.6 * k, 0.4), 0.5 * s2, 0.5 * s2); });
      for (let k = 0; k < 5; k++) { const x = -3.5 + ((t - 57.6) * 1.3 + k * 1.3); if (x < 4.6) walker(10 + k, TOUR[k % 7], `t${k % 7}`, H(x, 0, -3.3 - 0.3 * (k % 2)), 1, 0, k % 2 ? "grin" : "laugh", 1.6); }
      card(out, "case0", 160, 250, suitcase("#c8323a"), H(5.8, 0.3, -2.2), 0.36, 0.56);
      break;
    }
    case 23: {
      // close: the English-speaking guide says hello; our Filipino escort lifts the flag
      const H = (xx: number, y: number, z: number) => Cp(HT[0] + xx, y, HT[2] + z);
      veh("bus", "#1e5a8a", H(0, 0, 0), Math.PI / 2);
      const g: V3 = H(-1.3, 0, -2.6), e: V3 = H(0.45, 0, -2.8);
      P({ i: 6, o: GUIDE, key: "gd", at: g, fo: stand(ex<Expr>(t, [0, "smile"], [T_ENG, "grin"]), { wave: t > T_ENG && t < T_FIL ? q(Math.sin(t * 8), 4) : undefined }) });
      { const k = pop(t, T_ENG + 0.1); if (k > 0 && t < T_FIL) card(out, "hello", 360, 240, bubble("Hello!"), near(g, 2.35, 0.25, 0.2), 0.62 * k, 0.41 * k); }
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_FIL, "proud"], [T_ESC, "laugh"]), { prop: t > T_FIL - 0.2 ? "paperUp" : "point" }) });
      if (t > T_FIL - 0.2) flagAt(e, 0.3, 1.95 + 0.1 * clamp01((t - T_FIL) / 0.3), 1.05); else flagAt(e, 0.42, 1.5, 1.0);
      if (t > T_ESC && t < T_ESC + 0.6) card(out, "stz", 420, 220, (p) => fxStars(p, (t - T_ESC) / 0.6), near(e, 2.3, 0, 0.3), 0.8, 0.42);
      break;
    }
    case 24: {
      // the office: the escort reveals the price on the board
      const pk = t < T_PRICE - 0.05 ? 0 : pop(t, T_PRICE - 0.05);
      card(out, `pb${q(pk, 8)}`, 600, 780, priceBoard(Math.min(1.25, pk)), Of(-2.6, 1.45, 3.38), 1.15, 1.5, { yaw: Math.PI });
      const sa = Math.min(1, Math.max(0, (t - 1960 / 30) / 0.4)); const e: V3 = Of(-1.1 + 1.6 * sa * sa * (3 - 2 * sa), 0, 2.6);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_PRICES, "grin"], [T_PRICE, "proud"], [T_PERSON, "laugh"]), { prop: null, wave: 1, headTilt: 0.04 }) });
      if (t > T_PRICE && t < T_PRICE + 0.7) card(out, "stp", 420, 220, (p) => fxStars(p, (t - T_PRICE) / 0.7), Of(-2.6, 1.9, 3.3), 1.0, 0.52);
      P({ i: 7, o: TOUR[3], key: "t3", at: Of(1.0, 0, -0.3), fo: { mode: "sit", expr: ex<Expr>(t, [0, "neutral"], [T_PRICE + 0.3, "shock"], [T_PRICE + 1.2, "grin"]) }, blob: false });
      break;
    }
    case 25: {
      // the big group photo under Table Mountain: 36 travellers, the escort front and centre
      const G = (xx: number, y: number, z: number) => Cp(GP[0] + xx, y, GP[2] + z);
      const n = [11, 12, 12];
      let i = 0;
      n.forEach((cnt, r) => { for (let c = 0; c < cnt; c++) { const x = (c - (cnt - 1) / 2) * 0.82 + (r % 2 ? 0.2 : 0), z = 0.9 + r * 0.9; i++;
        P({ i: 60 + i, o: TOUR[(i * 3) % 7], key: `t${(i * 3) % 7}`, at: G(x, r * 0.25, z), blob: r === 0, fo: stand(t > T_35 ? (i % 3 ? "laugh" : "grin") : (i % 2 ? "smile" : "grin"), t > T_35 && i % 2 ? cheer(i, 2.0) : { wave: i % 4 === 0 ? q(Math.sin(t * 6 + i), 4) : undefined }) }); } });
      P({ i: 1, o: ESC, key: "esc", at: G(0, 0, 0), fo: stand(ex<Expr>(t, [0, "grin"], [T_GROUPS, "laugh"], [T_35, "proud"]), { prop: "point" }) }); flagAt(G(0, 0, 0), 0.4, 1.55);
      break;
    }
    case 26: {
      // top-down on the desk: the NOT INCLUDED card gets ticked off item by item; the passport beside it
      const k = t < T_VISA ? 0 : t < T_INS ? 1 : t < T_TIPS ? 2 : t < T_TAXES ? 3 : 4;
      card(out, `ni${k}`, 500, 660, notIncl(k), Of(0.18, 0.885, 2.45), 0.5, 0.66, { flat: true, rot: Math.PI + 0.06 });
      card(out, "pass", 260, 360, passport, Of(-0.42, 0.886, 2.38), 0.26, 0.36, { flat: true, rot: Math.PI - 0.3 });
      card(out, "case0", 160, 250, suitcase("#c8323a"), Of(0.75, 0.888, 2.6), 0.2, 0.31, { flat: true, rot: Math.PI + 0.5 });
      if (t > T_EXTRA && t < T_EXTRA + 0.6) card(out, "ste", 420, 220, (p) => fxStars(p, (t - T_EXTRA) / 0.6), Of(0.18, 0.95, 2.45), 0.5, 0.26, { flat: true, rot: Math.PI });
      break;
    }
    case 27: {
      // low key: the seat chart fills; the last seats blink; the escort looks to camera
      const k = lerp(0.78, 0.92, clamp01((t - T_SEATS) / 0.6));
      card(out, `sc${q(k, 36)}${Math.floor(t * 4) % 2}`, 640, 480, seatChart(k, Math.floor(t * 4) % 2 === 0), Of(2.4, 2.0, 5.92), 1.7, 1.28, { yaw: Math.PI });
      P({ i: 1, o: ESC, key: "esc", at: Of(1.72, 0, 4.2), fo: stand(ex<Expr>(t, [0, "nervous"], [T_LIMITED, "shock"]), { prop: "point", headTilt: -0.06 }) });
      break;
    }
    case 28: {
      // the storefront: jeepneys pass, travellers walk in, the escort waves them through the door
      const F = (xx: number, y: number, z: number) => Fr(xx, y, z);
      veh("jeepney", "#d8dce4", F(-7.5, 0, 1.6), Math.PI / 2);
      veh("jeepney", "#f4e8c8", F(-40 + 9 * (t - 76.8), 0, -2.2), Math.PI / 2);
      const e: V3 = F(1.6, 0.18, 4.6);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_INQ, "grin"], [T_BOOK, "laugh"], [T_BIYAHE, "proud"]), { wave: q(Math.sin(t * 6), 4) }) }); flagAt(e, -0.36, 1.5, 0.9);
      for (let k = 0; k < 5; k++) { const x = -14 + ((t - 76.8) * 1.4 + k * 2.6); if (x < 0.4) walker(10 + k, TOUR[(k + 1) % 7], `t${(k + 1) % 7}`, F(x, 0.18, 4.2 + 0.4 * (k % 2)), 1, 0, k % 2 ? "grin" : "smile", 1.6); }
      if (t < 2372 / 30) for (let k = 0; k < 4; k++) walker(20 + k, TOUR[(k + 4) % 7], `t${(k + 4) % 7}`, F(18 - ((t * 1.2 + k * 5) % 30), 0.18, -12.4), -1, 0, "smile", 1.4);
      if (t > T_BIYAHE && t < T_BIYAHE + 0.8) card(out, "sts", 420, 220, (p) => fxStars(p, (t - T_BIYAHE) / 0.8), F(0, 4.6, 5.8), 3.2, 1.6);
      break;
    }
    case 29: {
      // finale: the jeep full of cheering travellers rolls into the sunset; giraffes, an elephant and birds
      const x = jeep29X(t);
      jeep(Sv, x, 0, Math.PI / 2, [
        { o: ESC, key: "esc", i: 1, expr: ex<Expr>(t, [0, "laugh"], [T_TOGETHER, "proud"]), fo: { prop: "point" }, flag: true },
        { o: TOUR[0], key: "t0", i: 2, expr: "laugh", fo: cheer(0) },
        { o: TOUR[1], key: "t1", i: 3, expr: "laugh", fo: cheer(1) },
        { o: TOUR[4], key: "t4", i: 4, expr: "grin", fo: cheer(2) },
        { o: TOUR[3], key: "t3", i: 5, expr: "laugh", fo: cheer(3) },
        { o: TOUR[6], key: "t6", i: 6, expr: "laugh", fo: cheer(4) },
      ], 1);
      dust(x, 0, 0.3, 4);
      animal("gir", 500, 820, giraffeT((t * 0.5) % 1), Sv(x + 10, 0, 24), 3.6, 1, 0, 0.03, 0);
      animal("gir", 500, 820, giraffeT((t * 0.5 + 0.5) % 1), Sv(x + 15, 0, 28), 3.0, 1, 0, 0.03, 0);
      animal("ele", 700, 600, elephantT((t * 0.4) % 1), Sv(x - 6, 0, 26), 5.4, 1, 0, 0.05, 0);
      for (let k = 0; k < 7; k++) card(out, `bd${Math.round(((t * 3 + k * 0.3) % 1) * 6)}`, 120, 100, bird((t * 3 + k * 0.3) % 1), Sv(x - 4 + 2.2 * k + 3 * (t - 82), 10 + (k % 3) * 1.2 + 0.4 * k, 24), 0.7, 0.6);
      break;
    }
  }
  void bodySide; void CARD_K; void smooth; void T_WALK; void T_2027; void T_FEEL; void T_RIDE; void T_CITY; void T_STAND; void T_INCL; void T_LETS; void T_AFR2; void T_LION; void T_DAVAO; void T_QATAR; void T_DIG; void T_DANCE; void T_SEAL; void T_EXTRA; void T_TWO4; void T_LUX; void T_PENG; void T_HI; void T_CEBU;
  void T_HOTELS; void T_TOURS; void T_GROUPS; void Ai; void Jb; void Of; void SA; void planeRun; void planeJob; void walkX; void lwX; void jeep10X; void jeep12X; void heliPos; void cabPos; void planeCape; void jeep1X; void jeep29X; void T_ADV; void T_BEAST; void T_CARNI; void T_LIONS; void T_RHYTHM; void T_SAFARI; void T_ELE; void T_ZEB; void T_LTWO; void T_TABLE; void T_TASTE; void T_HOPE; void T_FLIGHTS; void T_MEALS; void T_ENG; void T_FIL; void T_ESC; void T_PRICES; void T_PRICE; void T_35; void T_VISA; void T_INS; void T_TIPS; void T_TAXES; void T_SEATS; void T_LIMITED; void T_INQ; void T_BOOK; void T_BIYAHE; void T_TOGETHER; void T_MANDELA; void T_PERSON;
  return out;
};
export { FPS };
