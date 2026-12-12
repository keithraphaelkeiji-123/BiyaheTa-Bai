// "Tales of Lapland 2027" cast as lit flat sprites in the 3D world (same card system as the earlier shorts): the recurring
// Filipino tour escort (orange parka, red knit beanie, PH flag), the tour group, Santa, a Sami herder, a fisher, a guard,
// and the animals as flat ink cards (reindeer, huskies, king crab).
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, fxSplash, fxCloud, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, lerp, Ai, Of, Fr, Hu, Ac, at, ARC, CITY, FJ, CB, AR, SP, SC, TRZ, FC, IH, AB, LH, KC, NB, NT, HEL, PAL, AKE, OPE, VIG, SHOP,
  planeRun, planeLand, planeSky, planeNorth, archZ, rdX, hkX, smX, huntZ, cabPos, shopZ, auroraAt,
  T_17, T_20, T_2027, T_40, T_5588, T_ABI, T_AGAIN, T_AKER, T_BED, T_BIYAHE, T_CABLE, T_CEBU3, T_CERT, T_CRAB, T_CROSS, T_DANCE, T_DOLL, T_ENG, T_EXTRA, T_EYES, T_FIL, T_FIN, T_FIRE, T_GREEN, T_HEL, T_HELS2, T_HUNT, T_HUSK, T_ICE, T_INCL, T_INQ, T_INS, T_INTL, T_KIRK, T_LIGHTS, T_LIMITED, T_LUNCH, T_MAR, T_MARSH, T_MEALS, T_NARV, T_NARV2, T_NOR, T_OSLO2, T_PALACE, T_PHOTO, T_PRICES, T_RACE, T_REIN, T_ROV2, T_RUN, T_SANTA, T_SAUNA, T_SEATS, T_SEE, T_SHOP, T_SKY, T_SLEDGE, T_SNOW, T_SNOWMO, T_SWE, T_TAXES, T_TIPS, T_TOUR, T_TOURS, T_VIGE, T_VIL, T_VISA, T_WATER, T_WEATHER, T_YES,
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

export type Kind = "jeep" | "plane" | "cable" | "heli" | "boat" | "bus" | "jeepney" | "snowmob" | "sledge" | "dogsled" | "tram";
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

// ---------------- our cast (all original) ----------------
const PH = ["#e8b88a", "#d9a57a", "#c99067", "#f0c8a0"];
const NO = ["#f2d2b8", "#e8c4a4", "#f6dcc6", "#dcb490"];
/** our lead: the Filipino tour escort, orange parka, red knit beanie with a white pompom, the PH flag */
const ESC: Outfit = { jacket: "#f07a1e", pants: "#3a3a46", boots: "#3a2a1a", hat: "beanie", cap: "#c8323a", skin: PH[1], belt: "#3a2a1a", buttons: "#f4f0e4" };
const TOUR: Outfit[] = [
  { jacket: "#3ab0c8", pants: "#3a3a46", boots: "#f0f0f0", hat: "beanie", cap: "#f4f0e8", skin: PH[0] },
  { jacket: "#e8503a", pants: "#2a3a6a", boots: "#2a2a2a", hat: "beanie", cap: "#2a3a6a", skin: PH[2] },
  { jacket: "#f0c040", pants: "#4a5a8a", boots: "#2a2a2a", hat: "long", hair: "#2a1e18", skin: PH[3] },
  { jacket: "#6a9a4a", pants: "#2a2a30", boots: "#3a2a1a", hat: "beanie", cap: "#e8a030", skin: PH[1], moustache: "#2a1e18" },
  { jacket: "#b85a9a", pants: "#3a3a46", boots: "#f0f0f0", hat: "beanie", cap: "#f4f0e8", skin: PH[2] },
  { jacket: "#3a5aa8", pants: "#8a7a5a", boots: "#2a2a2a", hat: "cap", cap: "#c8323a", skin: PH[0] },
  { jacket: "#f4f0e4", pants: "#3a4a6a", boots: "#c8323a", hat: "beanie", cap: "#3ab0c8", skin: PH[3], build: "kid" },
];
const SANTA: Outfit = { jacket: "#d8262e", pants: "#d8262e", boots: "#1e1e1e", hat: "santa", beard: "#f8f6f0", moustache: "#f8f6f0", belt: "#1e1e1e", buttons: "#f8f6f0", build: "stout", skin: "#f2c8a8" };
const GUIDE: Outfit = { jacket: "#2a6a8a", pants: "#3a3a46", boots: "#2a2020", hat: "beanie", cap: "#f4f0e8", skin: NO[0], buttons: "#f4f0e4" };
const HERDER: Outfit = { jacket: "#2a4aa8", pants: "#2a2a3a", boots: "#6a4a32", hat: "cap", cap: "#c8323a", skin: NO[3], belt: "#e8c030", sash: "#c8323a" };
const FISHER: Outfit = { jacket: "#e8c030", pants: "#2a2a30", boots: "#1e1e1e", hat: "beanie", cap: "#2a3a6a", skin: NO[1], moustache: "#8a6a4a" };
const GUARD: Outfit = { jacket: "#1e2440", pants: "#1e2440", boots: "#1a1a1a", hat: "tophat", skin: NO[2], belt: "#f4f0e4", buttons: "#e8c45a" };
const TOWEL = (k: number): Outfit => ({ jacket: "#f4f0e8", pants: PH[k % 4], boots: PH[k % 4], hat: "hair", hair: "#1e1614", skin: PH[k % 4] });
const WAITER: Outfit = { jacket: "#f4f0e8", pants: "#2a2a30", boots: "#1a1a1a", hat: "hair", hair: "#c8a060", skin: NO[0], sash: "#2a4aa8" };

let TINT = "#ffffff", TK = 0;
const tc = (c: string) => (TK ? mix(c, TINT, TK) : c);
const limb = (p: Pen, pts: [number, number][], w: number, c: string, ink = 9) => { p.stroke(pts, w + 2 * ink); p.stroke(pts, w, c); };
const eye = (p: Pen, x: number, y: number, r: number) => { p.ell(x, y, r, r * 1.15, "#ffffff", 4); p.dot(x + r * 0.25, y + r * 0.1, r * 0.55); p.dot(x + r * 0.4, y - r * 0.2, r * 0.18, "#ffffff"); };
/** a reindeer in profile facing right (600 x 520): brown coat, white neck ruff, branched antlers, a bright harness */
const reindeer = (ph: number, harness: number) => (p: Pen) => {
  const c = tc("#7a5a40"), dk = tc("#5a4030"), lt = tc("#efe8dc"), ant = tc("#a08a6a");
  const leg = (x: number, a: number, col2: string) => { const k = x + 20 * Math.sin(a), f = x + 12 * Math.sin(a); limb(p, [[x, 300], [k, 390], [f, 470]], 20, col2, 7); p.ell(f + 4, 476, 16, 9, "#2a2420", 5); p.stroke([[k - 9, 392], [k + 9, 392]], 5, lt); };
  leg(170, ph * 6.28 + 3.14, dk); leg(390, ph * 6.28, dk);
  p.ell(110, 250, 22, 16, lt, 6); // tail
  p.ell(280, 270, 170, 78, c, 10); p.ell(285, 310, 120, 30, tc("#9a7a5a"), 0);
  leg(200, ph * 6.28, c); leg(420, ph * 6.28 + 3.14, c);
  p.poly([[400, 230], [460, 120], [520, 110], [530, 160], [470, 300]], c, 9); // neck
  p.poly([[410, 250], [450, 170], [478, 200], [470, 320], [430, 320]], lt, 6); // white ruff
  if (harness) { p.stroke([[300, 198], [420, 300]], 16, "#c8323a"); p.stroke([[300, 198], [420, 300]], 6, "#f0c030"); p.stroke([[180, 220], [190, 330]], 14, "#2a5aa8"); }
  // antlers
  const br = (pts: [number, number][]) => { p.stroke(pts, 15); p.stroke(pts, 8, ant); };
  br([[488, 92], [470, 40], [430, 8], [390, 0]]); br([[470, 42], [490, 10]]); br([[448, 20], [440, -6]]);
  br([[520, 94], [530, 40], [560, 6], [596, 4]]); br([[532, 40], [560, 34]]); br([[548, 16], [556, -6]]);
  p.ell(470, 82, 14, 24, c, 6, 0, 360, -30); // ear
  p.ell(530, 120, 50, 36, c, 9, 0, 360, 25); p.ell(568, 140, 26, 20, tc("#c8b498"), 6); p.ell(586, 136, 9, 8, "#2a2420", 0);
  eye(p, 532, 108, 9);
};
/** a husky in profile facing right, galloping (420 x 260): grey back, white face mask and belly, a curled tail, red harness */
const husky = (ph: number) => (p: Pen) => {
  const g2 = tc("#5e6470"), w = tc("#f2f0ec");
  const a = ph * 6.28, s = Math.sin(a);
  const leg = (x: number, y: number, ang: number, col2: string) => { const fx = x + 46 * Math.sin(ang), fy = y + 70 - 16 * Math.max(0, Math.cos(ang)); limb(p, [[x, y], [(x + fx) / 2 + 6, (y + fy) / 2], [fx, fy]], 15, col2, 6); p.ell(fx + 4, fy + 4, 11, 6, col2, 4); };
  leg(120, 150, a + 2.6, tc("#c8c8c8")); leg(300, 150, a + 0.6, tc("#c8c8c8"));
  p.stroke([[80, 120], [50, 80], [70, 50], [100, 66]], 34); p.stroke([[80, 120], [50, 80], [70, 50], [100, 66]], 18, g2); // tail
  p.ell(210, 130 - 6 * s, 120, 48, g2, 9); p.ell(220, 154 - 6 * s, 90, 22, w, 0);
  p.stroke([[150, 92], [170, 170]], 12, "#c8323a"); p.stroke([[260, 92], [270, 170]], 12, "#c8323a"); p.stroke([[150, 120], [260, 120]], 8, "#c8323a");
  leg(140, 150, a + 0.6 + 3.14, w); leg(290, 150, a + 2.6 + 3.14, w);
  p.ell(340, 92 - 6 * s, 48, 40, g2, 8); p.ell(362, 104 - 6 * s, 30, 26, w, 0); p.ell(396, 106 - 6 * s, 24, 14, w, 6); p.ell(416, 102 - 6 * s, 8, 7, "#1e1e24", 0);
  for (const x of [318, 346]) p.poly([[x - 12, 64 - 6 * s], [x + 2, 30 - 6 * s], [x + 14, 64 - 6 * s]], g2, 6);
  eye(p, 366, 86 - 6 * s, 7); p.stroke([[398, 118 - 6 * s], [410, 124 - 6 * s]], 4); p.ell(402, 124 - 6 * s, 8, 10, "#e86a8a", 3); // tongue
};
/** a red king crab, top-front view (700 x 520): a broad spiny carapace, six long jointed spiky legs, a big and a small claw,
 *  stalk eyes, the cream underside showing at the joints; k wiggles the legs */
const crab = (k: number) => (p: Pen) => {
  const c = tc("#c8301c"), dk = tc("#8e1e14"), hi = tc("#f0643a"), un = tc("#f6dcb8");
  const spikes = (a: [number, number], b: [number, number], n: number, sz: number) => { for (let j = 1; j <= n; j++) { const u = j / (n + 1), x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
    const nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny) || 1; const sx = (ny > 0 ? -1 : 1);
    p.poly([[x - 5, y], [x + 5, y], [x + sx * nx / L * sz, y + sx * ny / L * sz]], dk, 2); } };
  const seg = (a: [number, number], b: [number, number], w: number) => { limb(p, [a, b], w, c, 7); p.stroke([[a[0], a[1] + w * 0.18], [b[0], b[1] + w * 0.18]], w * 0.3, hi); spikes(a, b, 4, 9); p.ell(b[0], b[1], w * 0.55, w * 0.55, un, 5); };
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const w = 10 * Math.sin(k * 6.28 + i * 1.3 + (s > 0 ? 0.7 : 0)), bx = 350 + s * (95 + i * 12), by = 250 + i * 26;
    const kx = 350 + s * (215 + i * 25), ky = 150 + i * 60 + w, fx = 350 + s * (318 + i * 6), fy = 400 + i * 34 - w * 0.5, tx = fx + s * 22, ty = fy + 70;
    seg([bx, by], [kx, ky], 30 - i * 3); seg([kx, ky], [fx, fy], 24 - i * 3); limb(p, [[fx, fy], [tx, ty]], 13, dk, 6); }
  // claws: a big one (right) and a small one
  for (const s of [-1, 1]) { const big = s > 0 ? 1.25 : 0.85, ax = 350 + s * 60, ay = 300, ex = 350 + s * 110, ey = 380, cx = 350 + s * 70, cy = 430;
    seg([ax, ay], [ex, ey], 26 * big); limb(p, [[ex, ey], [cx, cy]], 30 * big, c, 7);
    p.ell(cx, cy + 10 * big, 34 * big, 26 * big, c, 7); p.poly([[cx - 6 * big, cy + 26 * big], [cx - 30 * big * s, cy + 66 * big], [cx + 4 * big * s, cy + 40 * big]], c, 5);
    p.poly([[cx + 10 * big, cy + 24 * big], [cx + 28 * big * s, cy + 62 * big], [cx + 2 * big, cy + 36 * big]], dk, 5); }
  // carapace: a broad rounded heart shape with spines
  const sh: [number, number][] = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * 2 * i / 40, r = 1 + 0.1 * Math.cos(2 * a) - 0.12 * Math.max(0, Math.sin(a - Math.PI)) ; sh.push([350 + 150 * Math.cos(a) * r, 250 + 112 * Math.sin(a) * r * (Math.sin(a) > 0 ? 0.9 : 1.05)]); }
  p.poly(sh, c, 11); p.ell(350, 222, 100, 58, hi, 0); p.ell(318, 205, 36, 18, tc("#ff9a6a"), 0);
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, x = 350 + 128 * Math.cos(a) * (0.6 + 0.4 * (i % 3) / 2), y = 250 + 92 * Math.sin(a) * (0.6 + 0.4 * (i % 3) / 2);
    p.poly([[x - 7, y + 4], [x + 7, y + 4], [x, y - 12]], dk, 3); }
  p.stroke([[300, 268], [350, 300], [400, 268]], 6, dk);
  for (const s of [-1, 1]) { p.stroke([[350 + s * 22, 150], [350 + s * 30, 112]], 9); eye(p, 350 + s * 30, 104, 11); }
};
const flagPH = (p: Pen) => {
  p.stroke([[20, 300], [20, 10]], 10, "#5a3a22");
  p.poly([[24, 14], [210, 14], [210, 66], [24, 66]], "#0038a8", 6); p.poly([[24, 66], [210, 66], [210, 118], [24, 118]], "#ce1126", 6);
  p.poly([[24, 14], [114, 66], [24, 118]], "#ffffff", 6); p.ell(52, 66, 13, 13, "#fcd116", 0);
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; p.stroke([[52 + 16 * Math.cos(a), 66 + 16 * Math.sin(a)], [52 + 24 * Math.cos(a), 66 + 24 * Math.sin(a)]], 4, "#fcd116"); }
  for (const [x, y] of [[34, 26], [34, 106], [96, 66]] as const) p.ell(x, y, 5, 5, "#fcd116", 0);
};
const flagFI = (p: Pen) => { p.stroke([[20, 300], [20, 10]], 10, "#5a3a22"); p.poly([[24, 14], [210, 14], [210, 118], [24, 118]], "#ffffff", 6); p.g.fillStyle = "#1e4aa8"; p.g.fillRect(24, 54, 186, 26); p.g.fillRect(72, 14, 26, 104); };
const flame = (k: number) => (p: Pen) => {
  const tongue = (x: number, w: number, hgt: number, sway: number, fill: string) => { const pts: [number, number][] = [];
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; const yy = 392 - hgt * (1 - Math.cos(a)) / 2; const ww = w * Math.sin(a) * (1 - 0.55 * (1 - Math.cos(a)) / 2); pts.push([x - ww + sway * (1 - Math.cos(a)) / 2, yy]); }
    for (let i = 16; i >= 0; i--) { const a = (i / 16) * Math.PI; const yy = 392 - hgt * (1 - Math.cos(a)) / 2; const ww = w * Math.sin(a) * (1 - 0.55 * (1 - Math.cos(a)) / 2); pts.push([x + ww + sway * (1 - Math.cos(a)) / 2, yy]); }
    p.poly(pts, fill, 0); };
  for (let i = 0; i < 5; i++) { const x = 60 + i * 45, s = Math.sin(k * 6.28 + i * 1.7); tongue(x, 34, 250 + 80 * s, 26 * Math.sin(k * 6.28 * 2 + i), "#e8401e"); }
  for (let i = 0; i < 4; i++) { const x = 82 + i * 45, s = Math.sin(k * 6.28 + i * 2.3 + 1); tongue(x, 28, 190 + 60 * s, 20 * Math.sin(k * 12.6 + i * 1.3), "#ff8a24"); }
  for (let i = 0; i < 3; i++) { const x = 105 + i * 45, s = Math.sin(k * 6.28 + i * 1.1 + 2); tongue(x, 22, 130 + 40 * s, 14 * Math.sin(k * 12.6 + i), "#ffd040"); }
  tongue(150, 26, 80 + 20 * Math.sin(k * 6.28), 0, "#fff6c8");
};
const suitcase = (c: string) => (p: Pen) => { p.poly([[20, 60], [140, 60], [140, 230], [20, 230]], c, 8); p.stroke([[60, 60], [60, 20], [100, 20], [100, 60]], 8, "#2a2a2a"); p.stroke([[20, 120], [140, 120]], 5, "#2a2a2a"); p.ell(40, 240, 10, 10, "#2a2a2a", 0); p.ell(120, 240, 10, 10, "#2a2a2a", 0); };
const flashStar = (p: Pen) => { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 60 : 140; p.stroke([[150, 150], [150 + r * Math.cos(a), 150 + r * Math.sin(a)]], 12, "#ffffff"); } p.ell(150, 150, 40, 40, "#ffffff", 0); };
const motionL = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 14 * (i % 2), 30 + i * 46], [280 - 40 * (i % 2), 30 + i * 46]], 9, "#f4f0e4"); };
const bird = (k: number) => (p: Pen) => { const w = 30 * Math.sin(k * 6.28); p.stroke([[10, 50 - w], [60, 60], [110, 50 - w]], 9, "#2a1e24"); };
/** soft white puff (snow spray, steam, breath) on a 300 x 300 canvas */
const snowPuff = (t: number) => (p: Pen) => { for (let i = 0; i < 6; i++) { const a = rad(150 + i * 48), d = 30 + 80 * t, r = (40 + 18 * (i % 2)) * (1 - 0.5 * t);
  p.ell(150 + d * Math.cos(a), 170 + d * 0.5 * Math.sin(a), r, r * 0.85, `rgba(246,249,255,${(0.9 * (1 - t)).toFixed(3)})`, 0); } };
const flake = (p: Pen) => { p.ell(16, 16, 12, 12, "rgba(255,255,255,0.95)", 0); };
const streak = (p: Pen) => { p.stroke([[6, 10], [120, 22]], 7, "rgba(150,165,195,0.75)"); p.stroke([[10, 12], [116, 21]], 3, "rgba(255,255,255,0.95)"); };
const rad = (d: number) => (d * Math.PI) / 180;
const marshStick = (burnt: number) => (p: Pen) => { p.stroke([[10, 390], [150, 40]], 9, "#7a5a3a"); p.ell(158, 28, 22, 18, burnt ? "#d8a060" : "#fbf6ea", 5, 0, 360, -30); if (burnt) p.ell(166, 22, 10, 8, "#8a5a2a", 0); };
const spark = (p: Pen) => { p.ell(30, 30, 12, 12, "#ffd060", 0); p.ell(30, 30, 6, 6, "#fff8d0", 0); };
const headlamp = (p: Pen) => { p.ell(40, 40, 30, 30, "rgba(255,250,210,0.55)", 0); p.ell(40, 40, 14, 14, "#fffbe0", 0); };
const ladleDrop = (p: Pen) => { p.ell(20, 24, 10, 14, "#9ad8ff", 3); };
const pot = (p: Pen) => { p.poly([[20, 40], [280, 40], [280, 280], [20, 280]], null, 8); for (let i = 0; i <= 6; i++) { p.stroke([[20 + i * 43, 40], [20 + i * 43, 280]], 6, "#3a4a5a"); p.stroke([[20, 40 + i * 40], [280, 40 + i * 40]], 6, "#3a4a5a"); } p.stroke([[150, 40], [150, 0]], 6, "#e8c030"); };
/** a wooden platter of king crab legs, top view (640 x 400): red spiny leg segments split to show the white meat,
 *  a claw, lemon wedges, a bowl of melted butter and fresh dill */
const crabPlate = (p: Pen) => {
  p.ell(320, 200, 306, 186, "#9a6438", 9); p.ell(320, 200, 270, 156, "#b87a46", 0);
  for (let i = 0; i < 8; i++) p.stroke([[80 + i * 64, 90 + 20 * Math.sin(i)], [100 + i * 64, 310 - 20 * Math.cos(i)]], 3, "rgba(90,50,20,0.35)");
  const leg = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    limb(p, [[x0, y0], [x1, y1]], w, "#d8401e", 6); p.stroke([[x0, y0 - w * 0.2], [x1, y1 - w * 0.2]], w * 0.3, "#f2774a");
    const n = 5; for (let j = 1; j < n; j++) { const u = j / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; p.dot(x, y - w * 0.32, 4, "#8e1e14"); }
    p.ell(x1, y1, w * 0.48, w * 0.48, "#fbf3e6", 4); p.ell(x1, y1, w * 0.26, w * 0.26, "#f2c8a8", 0); };
  leg(110, 120, 330, 170, 38); leg(120, 230, 340, 215, 40); leg(150, 300, 350, 255, 36);
  leg(560, 110, 380, 165, 34); leg(540, 290, 390, 250, 36);
  // the claw
  limb(p, [[470, 200], [540, 205]], 36, "#d8401e", 6); p.ell(560, 205, 34, 26, "#d8401e", 6); p.poly([[580, 190], [616, 172], [594, 204]], "#d8401e", 4);
  // butter, lemons, dill
  p.ell(440, 320, 52, 34, "#f4f2ec", 6); p.ell(440, 316, 40, 24, "#f6d860", 0);
  for (const [x, y, a] of [[220, 330, 0.3], [270, 344, -0.2]] as const) { p.g.save(); p.g.translate(x, y); p.g.rotate(a); p.ell(0, 0, 34, 18, "#f8e050", 5); p.ell(0, -4, 26, 10, "#fff6a8", 0); p.g.restore(); }
  for (let i = 0; i < 7; i++) p.stroke([[190 + i * 9, 90], [180 + i * 12, 70]], 4, "#4a8a3a");
};
/** a soup or stew bowl, top view (300 x 220): lohikeitto (creamy salmon soup) or reindeer stew with mash and lingonberries */
const bowl = (kind: "salmon" | "stew") => (p: Pen) => {
  p.ell(150, 110, 140, 100, "#f4f2ec", 8); p.ell(150, 106, 112, 78, "#2a5a8a", 0); p.ell(150, 106, 100, 68, kind === "salmon" ? "#f4e2bc" : "#6a3a22", 0);
  if (kind === "salmon") { for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 20 + (i % 3) * 18; p.poly([[150 + r * Math.cos(a) - 14, 106 + r * 0.7 * Math.sin(a) - 9], [150 + r * Math.cos(a) + 14, 106 + r * 0.7 * Math.sin(a) - 9], [150 + r * Math.cos(a) + 12, 106 + r * 0.7 * Math.sin(a) + 9], [150 + r * Math.cos(a) - 12, 106 + r * 0.7 * Math.sin(a) + 9]], i % 3 ? "#f49a6a" : "#f0e0a0", 3); }
    for (let i = 0; i < 10; i++) p.stroke([[110 + i * 8, 80 + (i % 3) * 12], [116 + i * 8, 70 + (i % 3) * 12]], 4, "#3a8a3a"); }
  else { p.ell(110, 96, 46, 34, "#f6ecd0", 4); for (let i = 0; i < 10; i++) p.ell(160 + (i % 4) * 18, 80 + Math.floor(i / 4) * 22, 12, 8, "#8a4a2a", 3);
    for (let i = 0; i < 9; i++) p.ell(190 + (i % 3) * 13, 136 + Math.floor(i / 3) * 11, 6, 6, "#c8202e", 2); }
};
const bread = (p: Pen) => { p.ell(130, 80, 120, 70, "#b07a3a", 7); p.ell(130, 74, 100, 54, "#d8a060", 0);
  for (let i = 0; i < 4; i++) p.ell(80 + i * 34, 76 + (i % 2) * 10, 24, 16, "#c88a4a", 4); for (let i = 0; i < 4; i++) p.stroke([[66 + i * 34, 70], [92 + i * 34, 84]], 3, "#7a4a1a"); };
const mug = (p: Pen) => { p.ell(60, 60, 50, 50, "#f4f2ec", 6); p.ell(60, 60, 38, 38, "#5a3018", 0); p.ell(52, 52, 12, 8, "#8a5a38", 0); p.stroke([[106, 50], [122, 60], [106, 72]], 8); };
const candle = (p: Pen) => { p.poly([[20, 40], [44, 40], [44, 120], [20, 120]], "#fbf6ea", 4); p.ell(32, 26, 9, 16, "#ffd060", 0); p.ell(32, 30, 4, 7, "#fff8d0", 0); };
const ticket = (p: Pen) => { for (let k = 0; k < 3; k++) { p.g.save(); p.g.translate(60 + k * 34, 40 + k * 8); p.g.rotate(-0.25 + k * 0.2); p.poly([[0, 0], [190, 0], [190, 90], [0, 90]], k === 2 ? "#3ab0c8" : "#f8c830", 5); p.stroke([[140, 6], [140, 84]], 3, "#1e2430"); label(p, "TICKET", 70, 46, 30, "#1e2430", "sans-serif", 120); p.g.restore(); } };
const placard = (p: Pen) => { p.stroke([[200, 300], [200, 150]], 12, "#6a4428"); p.poly([[10, 10], [390, 10], [390, 170], [10, 170]], "#fbf6ea", 9); label(p, "MIN. 20", 200, 70, 82, "#c8323a"); label(p, "TO RUN", 200, 138, 46, "#1e2430"); };
const bag = (c: string) => (p: Pen) => { p.poly([[20, 60], [140, 60], [130, 220], [30, 220]], c, 7); p.stroke([[50, 60], [60, 20], [100, 20], [110, 60]], 6, "#2a2a2a"); };
const certificate = (p: Pen) => {
  p.poly([[10, 10], [590, 10], [590, 410], [10, 410]], "#f8eecc", 10); p.g.strokeStyle = "#1e4a9a"; p.g.lineWidth = 8; p.g.strokeRect(34, 34, 532, 352);
  label(p, "ARCTIC CIRCLE", 300, 96, 62, "#1e4a9a", "serif", 500); label(p, "CERTIFICATE", 300, 160, 46, "#a8322a", "serif", 460);
  label(p, "This certifies the crossing of", 300, 222, 26, "#3a3a46", "serif", 460); label(p, "66° 33′ N", 300, 266, 40, "#1e2430", "serif", 400);
  p.ell(470, 330, 42, 42, "#c8323a", 5); p.ell(470, 330, 28, 28, "#e8605a", 0); p.stroke([[110, 340], [300, 340]], 3, "#3a3a46");
};
/** the wall calendar, March 2027 (Mar 1 is a Monday); k1 = 6 circled, k2 = 17 circled, k3 = the trip days shaded */
const calendar = (k1: number, k2: number, k3: number) => (p: Pen) => {
  p.poly([[8, 8], [492, 8], [492, 612], [8, 612]], "#fbf8ef", 10); p.g.fillStyle = "#c8323a"; p.g.fillRect(20, 20, 460, 110);
  label(p, "MARCH 2027", 250, 76, 66, "#ffffff", "sans-serif", 420);
  ["M", "T", "W", "T", "F", "S", "S"].forEach((d, i) => label(p, d, 56 + i * 65, 160, 30, i > 4 ? "#c8323a" : "#3a3a46"));
  for (let d = 1; d <= 31; d++) { const i = (d - 1) % 7, r = Math.floor((d - 1) / 7), x = 56 + i * 65, y = 220 + r * 78;
    if (k3 > 0 && d >= 6 && d <= 6 + Math.floor(11 * k3)) { p.g.fillStyle = "rgba(248,200,48,0.7)"; p.g.fillRect(x - 30, y - 30, 60, 60); }
    label(p, String(d), x, y, 34, "#1e2430"); }
  const ring = (d: number, k: number) => { if (k <= 0) return; const i = (d - 1) % 7, r = Math.floor((d - 1) / 7), x = 56 + i * 65, y = 220 + r * 78; p.g.save(); p.g.strokeStyle = "#c8323a"; p.g.lineWidth = 7; p.g.beginPath(); p.g.ellipse(x, y, 34, 30, -0.2, 0, Math.PI * 2 * Math.min(1, k)); p.g.stroke(); p.g.restore(); };
  ring(6, k1); ring(17, k2);
};
/** the route map: Finland, Sweden, Norway, the stops, the flights drawn as they are named (k: intl, hel->rov, ground route, nar->osl) */
const routeMap = (k0: number, k1: number, k2: number, k3: number) => (p: Pen) => {
  const g = p.g; p.poly([[6, 6], [894, 6], [894, 614], [6, 614]], "#bfe0f4", 10);
  const P = (lat: number, lon: number): [number, number] => [70 + (lon - 4) * 26, 610 - (lat - 57.6) * 40];
  const land = (pts: [number, number][], c: string) => p.poly(pts.map(([la, lo]) => P(la, lo)), c, 5);
  land([[58, 6], [59, 5.2], [61, 4.9], [63, 7], [65, 11.5], [67, 13.5], [68.5, 15.5], [69.5, 18], [70.6, 23], [71, 27], [70.2, 31], [69.5, 31], [68.6, 28.5], [69, 23], [68.3, 20], [66, 15.5], [64, 13], [61, 12.4], [59.5, 11.8], [58.9, 10.5], [58.2, 8.5]], "#e8e4d4"); // Norway
  land([[55.5, 13], [58, 11.3], [59.5, 11.8], [61, 12.4], [64, 13], [66, 15.5], [68.3, 20], [69, 21], [67.5, 23.5], [65.8, 24.2], [64, 21.5], [62.5, 17.8], [60.5, 17.3], [59.3, 18.5], [57.5, 16.6], [56, 14.5]], "#f2e8c8"); // Sweden
  land([[60.2, 21.5], [60.5, 25.5], [60.6, 27.8], [62, 30.5], [64, 29.8], [66.5, 29.4], [68, 29], [69, 28.8], [69.9, 27.5], [69.5, 26], [68.6, 25], [69, 21], [67.5, 23.5], [65.8, 24.2], [64, 21.5], [62.5, 21.3], [61, 21.4]], "#f4f4f0"); // Finland
  label(p, "NORWAY", ...P(63.2, 9.5), 30, "#6a6a76"); label(p, "SWEDEN", ...P(62.6, 15.2), 30, "#6a6a76"); label(p, "FINLAND", ...P(63.2, 26.2), 30, "#6a6a76");
  const stops: [string, number, number][] = [["Helsinki", 60.17, 24.94], ["Rovaniemi", 66.5, 25.73], ["Saariselkä", 68.42, 27.41], ["Inari", 68.9, 27.03], ["Kirkenes", 69.73, 30.05], ["Levi", 67.8, 24.81], ["Kiruna", 67.86, 20.23], ["Abisko", 68.35, 18.83], ["Narvik", 68.44, 17.43], ["Oslo", 59.91, 10.75]];
  const S = (n: string) => { const s = stops.find((x) => x[0] === n)!; return P(s[1], s[2]); };
  const dash = (a: [number, number], b: [number, number], k: number, c: string) => { if (k <= 0) return; g.save(); g.setLineDash([16, 12]); g.strokeStyle = c; g.lineWidth = 7; g.beginPath(); g.moveTo(...a); g.lineTo(a[0] + (b[0] - a[0]) * Math.min(1, k), a[1] + (b[1] - a[1]) * Math.min(1, k)); g.stroke(); g.restore(); };
  // the international flight in from Cebu (off the map, bottom right)
  dash([890, 600], S("Helsinki"), k0, "#c8323a"); if (k0 > 0) { g.save(); g.fillStyle = "#c8323a"; g.font = "bold 28px sans-serif"; g.textAlign = "right"; g.fillText("from CEBU", 880, 578); g.restore(); }
  dash(S("Helsinki"), S("Rovaniemi"), k1, "#c8323a");
  const ground = ["Rovaniemi", "Saariselkä", "Inari", "Kirkenes", "Levi", "Kiruna", "Abisko", "Narvik"];
  const segs = ground.length - 1;
  for (let i = 0; i < segs; i++) { const kk = k2 * segs - i; if (kk <= 0) break; const a = S(ground[i]), b = S(ground[i + 1]); g.save(); g.strokeStyle = "#2a5aa8"; g.lineWidth = 6; g.beginPath(); g.moveTo(...a); g.lineTo(a[0] + (b[0] - a[0]) * Math.min(1, kk), a[1] + (b[1] - a[1]) * Math.min(1, kk)); g.stroke(); g.restore(); }
  dash(S("Narvik"), S("Oslo"), k3, "#c8323a");
  for (const [n] of stops) { const [x, y] = S(n); p.ell(x, y, 10, 10, "#1e2430", 0); p.ell(x, y, 5, 5, "#ffd060", 0); }
  for (const [n, dx, dy, al] of [["Helsinki", 14, 26, "left"], ["Rovaniemi", 14, 8, "left"], ["Kirkenes", -6, -20, "right"], ["Narvik", -14, 0, "right"], ["Oslo", -14, 8, "right"], ["Kiruna", 0, 30, "center"]] as const) {
    const [x, y] = S(n); g.save(); g.fillStyle = "#1e2430"; g.font = "bold 26px sans-serif"; g.textAlign = al; g.textBaseline = "middle"; g.fillText(n, x + dx, y + dy); g.restore(); }
  g.fillStyle = "#1e5a8a"; g.fillRect(6, 6, 888, 64); label(p, "TALES OF LAPLAND 2027 · OUR ROUTE", 450, 40, 36, "#ffffff", "sans-serif", 840);
};
const priceBoard = (k: number) => (p: Pen) => {
  p.poly([[8, 8], [592, 8], [592, 772], [8, 772]], "#f8f0dc", 12); p.g.fillStyle = "#1e5a8a"; p.g.fillRect(20, 20, 560, 150);
  label(p, "TALES OF LAPLAND 2027", 300, 70, 56, "#ffffff", "sans-serif", 530); label(p, "FINLAND · NORWAY · SWEDEN · 12 DAYS", 300, 135, 30, "#f8c830", "sans-serif", 530);
  label(p, "FROM", 300, 240, 50, "#3a3a46");
  if (k > 0) { p.g.save(); p.g.translate(300, 350); p.g.scale(k, k); label(p, "US$5,588", 0, 0, 120, "#c8323a", "sans-serif", 540); p.g.restore(); }
  else { p.poly([[90, 300], [510, 300], [510, 400], [90, 400]], "#f8c830", 6); label(p, "?", 300, 352, 90, "#1e2430"); }
  label(p, "PER PERSON", 300, 460, 54, "#1e2430"); p.stroke([[80, 520], [520, 520]], 4, "#c8b890");
  label(p, "for groups of 40 or more", 300, 580, 38, "#3a3a46", "sans-serif", 520);
  label(p, "Cebu · March 6–17, 2027", 300, 650, 34, "#3a3a46", "sans-serif", 520);
  label(p, "Biyahe' ta Bai Travel and Tours", 300, 728, 30, "#1e5a8a", "sans-serif", 540);
};
const notIncl = (k: number) => (p: Pen) => {
  p.poly([[8, 8], [492, 8], [492, 752], [8, 752]], "#fbf6ea", 10); p.g.fillStyle = "#c8323a"; p.g.fillRect(20, 20, 460, 100);
  label(p, "NOT INCLUDED", 250, 72, 58, "#ffffff", "sans-serif", 420);
  ["Visa", "Tips", "Travel insurance", "Bottled water", "Airline taxes"].forEach((s, i) => { const y = 190 + i * 104;
    if (k > i) { p.g.fillStyle = "rgba(248,200,48,0.75)"; p.g.fillRect(40, y - 40, 420, 80); }
    p.ell(70, y, 18, 18, k > i ? "#c8323a" : "#ffffff", 5); if (k > i) p.stroke([[60, y - 10], [80, y + 10]], 5, "#ffffff");
    p.g.fillStyle = "#1e2430"; p.g.textAlign = "left"; p.g.textBaseline = "middle"; p.g.font = "bold 46px sans-serif"; p.g.fillText(s, 110, y + 2, 340); });
  label(p, "(paid separately)", 250, 720, 32, "#6a6a76");
};
const passport = (p: Pen) => { p.poly([[10, 10], [250, 10], [250, 350], [10, 350]], "#1e2a5a", 8); p.ell(130, 150, 58, 58, null, 6); label(p, "PASSPORT", 130, 280, 40, "#e8c870", "serif", 220); };
const bottle = (p: Pen) => { p.poly([[40, 60], [100, 60], [104, 300], [36, 300]], "#bfe4f8", 6); p.poly([[56, 20], [84, 20], [84, 60], [56, 60]], "#2a6aa8", 5); p.poly([[38, 140], [102, 140], [102, 200], [38, 200]], "#2a8ac8", 0); };
const seatChart = (k: number, blink: boolean) => (p: Pen) => {
  p.poly([[8, 8], [632, 8], [632, 472], [8, 472]], "#fbf6ea", 10); label(p, "SEATS", 320, 52, 54, "#1e2430");
  const n = 36, full = Math.round(k * n);
  for (let i = 0; i < n; i++) { const c = i % 9, r = Math.floor(i / 9), x = 60 + c * 60 + (c > 3 ? 30 : 0), y = 120 + r * 82;
    const taken = i < full, last = !taken && blink; p.poly([[x, y], [x + 44, y], [x + 44, y + 52], [x, y + 52]], taken ? "#c8323a" : last ? "#f8c830" : "#6ac86a", 5); p.stroke([[x + 4, y + 20], [x + 40, y + 20]], 4, "#ffffff"); }
};
const tagged = <A extends number[]>(f: (...a: A) => (p: Pen) => void) => (...a: A) => Object.assign(f(...a), { tag: a.map((v) => Math.round(v * 12)).join("_") });
const reindeerT = tagged(reindeer), huskyT = tagged(husky), crabT = tagged(crab);

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const aur = auroraAt(id, t);
  TINT = s.light === "golden" ? "#ff9a4a" : s.light === "night" ? (aur > 0.3 ? "#3a8a7a" : "#3a4a8a") : "#ffffff"; TK = s.light === "golden" ? 0.16 : s.light === "night" ? 0.3 : 0;
  const LK = s.light;
  const P = (g: Fig) => put(cam, out, t, g);
  const veh = (kind: Kind, color: string, a: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: a[0], y: a[1], z: a[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, a: V3, dx: number, dz: number, expr: Expr, rate = 1.6, mode: "march" | "stroll" = "stroll", scale = 1, prop: FrontOpts["prop"] = null) => {
    const [x, y, z] = a, v = viewOf(cam, x, z, dx, dz);
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, scale));
    else P({ i, o, key, at: a, fo: { mode, phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, prop }, blob: false, scale });
    blob(out, x, y, z, scale);
  };
  const near = (a: V3, up: number, side: number, fwd = 0.08): V3 => {
    const dx = cam.pos.x - a[0], dz = cam.pos.z - a[2], n = Math.hypot(dx, dz) || 1;
    return [a[0] + (dx / n) * fwd + cam.right.x * side, a[1] + up, a[2] + (dz / n) * fwd + cam.right.z * side];
  };
  const dirS = (dx: number, dz: number) => (dx * cam.right.x + dz * cam.right.z >= 0 ? 1 : -1);
  const animal = (key: string, cw: number, ch: number, draw: (p: Pen) => void, a: V3, w: number, dx: number, dz: number, foot = 0.06, shadow = 1) => {
    const hgt = w * ch / cw; card(out, `${key}${(draw as { tag?: string }).tag ?? ""}|${LK}${TK ? TINT : ""}`, cw, ch, draw, [a[0], a[1] + hgt * (0.5 - foot), a[2]], w * dirS(dx, dz), hgt);
    if (shadow) blob(out, a[0], a[1], a[2], shadow);
  };
  const flagAt = (a: V3, side = 0.42, up = 1.55, k = 1) => card(out, "flag", 220, 310, flagPH, near(a, up, side, 0.12), 0.42 * k, 0.6 * k, { rot: -0.08 + 0.05 * Math.sin(t * 5) });
  const puff = (key: string, a: V3, age: number, life: number, size: number) => { if (age > 0 && age < life) { const k = age / life; card(out, `${key}${Math.round(k * 8)}`, 300, 300, snowPuff(Math.round(k * 8) / 8), [a[0], a[1] + 0.3 + 0.5 * k, a[2]], size * (0.6 + 0.8 * k), size * (0.6 + 0.8 * k), { soft: true }); } };
  /** snow spray kicked up behind something moving along +x (dir = +1) at x */
  const spray = (x: number, y: number, z: number, n = 4, dir = 1, size = 1.4) => { for (let k = 0; k < n; k++) { const age = (t * 2.4 + k / n) % 1; puff(`spr${k}`, [x - dir * (1.2 + 2.6 * age), y, z + 0.5 * Math.sin(k * 2.1)], age, 1, size); } };
  /** falling snow around the lens: rate 0 calm .. 1 storm (sideways streaks) */
  const snowfall = (n: number, storm = 0) => {
    const fwd = [cam.right.z, 0, -cam.right.x];
    for (let k = 0; k < n; k++) { const d = 1.6 + 9 * hh(k, 41), sx = (hh(k, 42) - 0.5) * d * 1.1, fall = storm ? 3.2 : 0.7;
      const y0 = ((hh(k, 43) * 6 - t * fall * (0.7 + 0.6 * hh(k, 44))) % 6 + 6) % 6 - 2.5, drift = storm ? ((t * 9 * (0.8 + hh(k, 45)) + hh(k, 46) * 12) % 12) - 6 : 0.3 * Math.sin(t * 1.3 + k);
      const p: V3 = [cam.pos.x + fwd[0] * d + cam.right.x * (sx + drift), cam.pos.y + y0 + 0.2 * (d - 1.6), cam.pos.z + fwd[2] * d + cam.right.z * (sx + drift)];
      if (storm) card(out, "stk", 128, 32, streak, p, 0.36, 0.09, { soft: true, rot: -0.25 }); else card(out, "flk", 32, 32, flake, p, 0.035 + 0.025 * hh(k, 47), 0.035 + 0.025 * hh(k, 47), { soft: true }); }
  };
  const cheer = (k: number, rate = 2.2): Partial<FrontOpts> => ({ mode: "dance", phase: q((t * rate + k * 0.27) % 1, 12), wave: 1 } as Partial<FrontOpts>);
  const wv = (k = 0, r = 8) => q(Math.sin(t * r + k), 4);
  const Cb = (x: number, y: number, z: number) => at(ARC, CB, x, y, z);
  const Ar = (x: number, y: number, z: number) => at(ARC, AR, x, y, z);
  const Sp = (x: number, y: number, z: number) => at(ARC, SP, x, y, z);
  const Sc = (x: number, y: number, z: number) => at(ARC, SC, x, y, z);
  const Tr = (x: number, y: number, z: number) => Ac(x, y, TRZ + z);
  const Fc = (x: number, y: number, z: number) => at(ARC, FC, x, y, z);
  const Ih = (x: number, y: number, z: number) => at(ARC, IH, x, y, z);
  const Ab = (x: number, y: number, z: number) => at(ARC, AB, x, y, z);
  const Lh = (x: number, y: number, z: number) => at(ARC, LH, x, y, z);
  const Kc = (x: number, y: number, z: number) => at(FJ, KC, x, y, z);
  const He = (x: number, y: number, z: number) => at(CITY, HEL, x, y, z);
  const Pa = (x: number, y: number, z: number) => at(CITY, PAL, x, y, z);
  const Ak = (x: number, y: number, z: number) => at(CITY, AKE, x, y, z);
  const Op = (x: number, y: number, z: number) => at(CITY, OPE, x, y, z);
  const Vg = (x: number, y: number, z: number) => at(CITY, VIG, x, y, z);
  const Sh = (x: number, y: number, z: number) => at(CITY, SHOP, x, y, z);
  const birds = (n: number, base: V3, dx: number, sc = 0.6) => { for (let k = 0; k < n; k++) { const ph = (t * 3 + k * 0.3) % 1; card(out, `bd${Math.round(ph * 6)}`, 120, 100, bird(ph), [base[0] + 2.4 * k + dx * t, base[1] + (k % 3) * 0.9, base[2] + 1.3 * k], sc, sc * 0.84); } };

  switch (id) {
    case 1: {
      // hook: night over the glass cabins; the sky turns green on "green" and the lights start to dance; the escort gasps
      const e: V3 = Cb(0.55, 0, -5.4);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "neutral"], [T_GREEN, "shock"], [T_DANCE, "laugh"]), { headTilt: -0.06, prop: t > T_DANCE ? "point" : null, wave: t > T_DANCE + 0.4 ? 1 : undefined }) });
      P({ i: 2, o: TOUR[0], key: "t0", at: Cb(-1.3, 0, -3.6), fo: stand(ex<Expr>(t, [0, "smile"], [T_GREEN + 0.3, "shock"], [T_DANCE + 0.3, "grin"]), { prop: t > T_GREEN + 0.4 ? "phoneUp" : null }) });
      snowfall(26);
      break;
    }
    case 2: {
      // Cebu: the airliner thunders down the runway past the palms and lifts off
      const [x, y, pitch] = planeRun(t);
      veh("plane", "#b8282e", Ai(x, y, -40), Math.PI / 2, { pitch });
      birds(5, Ai(18, 12, -58), -4, 0.8);
      break;
    }
    case 3: {
      // the trail arch: the group walks toward us under TALES OF LAPLAND 2027; the escort leads with the flag
      const z = archZ(t);
      const e: V3 = Ar(0.4, 0.04, z);
      walker(1, ESC, "esc", e, 0, -1, ex<Expr>(t, [0, "grin"], [T_2027, "laugh"]), 1.6); flagAt(e, 0.42, 1.6);
      walker(2, TOUR[1], "t1", Ar(-0.9, 0.04, z + 1.1), 0, -1, "grin", 1.6);
      walker(3, TOUR[4], "t4", Ar(1.3, 0.04, z + 1.6), 0, -1, "smile", 1.6, "stroll", 1, "phoneUp");
      walker(4, TOUR[3], "t3", Ar(-0.3, 0.04, z + 2.6), 0, -1, "laugh", 1.6);
      walker(5, TOUR[6], "t6", Ar(0.9, 0.04, z + 3.2), 0, -1, "grin", 2.0, "stroll", 0.85);
      snowfall(18);
      break;
    }
    case 4: {
      // the signpost: the escort points at each arrow as it is named
      const e: V3 = Sp(-0.75, 0, -2.6);
      const tilt = t < T_SWE - 0.1 ? -0.12 : t < T_FIN - 0.1 ? 0.0 : 0.1;
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_NOR, "grin"], [T_FIN, "laugh"]), { prop: "point", headTilt: tilt }) }); flagAt(e, 0.38, 1.25, 0.8);
      P({ i: 2, o: TOUR[2], key: "t2", at: Sp(0.95, 0, -2.4), fo: stand(ex<Expr>(t, [0, "grin"], [T_SWE, "laugh"]), { prop: "phoneUp" }) });
      for (const [t0, y, xo] of [[T_NOR, 3.85, -0.62], [T_SWE, 3.35, 0.62], [T_FIN, 2.85, -0.62]] as const) if (t > t0 && t < t0 + 0.4) card(out, "fls", 300, 300, flashStar, Sp(xo, y, -0.4), 0.45, 0.45, { soft: true });
      snowfall(14);
      break;
    }
    case 5: {
      // above the clouds at sunset
      const p = planeSky(t);
      veh("plane", "#b8282e", p, Math.PI / 2, { roll: 0.06 });
      for (let k = 0; k < 4; k++) { const cx = ((k * 23 - t * 30) % 92 + 92) % 92; card(out, `cl${k}`, 600, 300, (pp) => fxCloud(pp, k), [p[0] - 46 + cx, p[1] - 8 - 2 * k, p[2] - 12 + 8 * k], 26, 13, { soft: true }); }
      break;
    }
    case 6: {
      // the calendar: 6 circled, 17 circled, the trip shaded in
      const k1 = clamp01((t - T_MAR - 0.3) / 0.35), k2 = clamp01((t - T_17) / 0.35), k3 = clamp01((t - T_17 - 0.4) / 0.6);
      card(out, `cal${q(k1, 6)}_${q(k2, 6)}_${q(k3, 11)}`, 500, 620, calendar(k1, k2, k3), Of(2.35, 2.05, 5.94), 0.9, 1.12, { yaw: Math.PI });
      P({ i: 1, o: ESC, key: "esc", at: Of(3.25, 0, 5.2), fo: stand(ex<Expr>(t, [0, "smile"], [T_MAR, "grin"], [T_17, "proud"]), { prop: "point", headTilt: -0.05 }) });
      break;
    }
    case 7: {
      // Helsinki: the guide leads the group across the square, the white cathedral behind; a tram rolls past
      veh("tram", "#2a8a4a", He(-60 + 9 * (t - 19.73), 0, -20.6), Math.PI / 2);
      const g: V3 = He(-0.6, 0, 2.2), e: V3 = He(1.3, 0, 1.4);
      P({ i: 6, o: GUIDE, key: "gd", at: g, fo: stand(ex<Expr>(t, [0, "smile"], [T_TOUR, "grin"]), { prop: "point" }) }); card(out, "flagFI", 220, 310, flagFI, near(g, 1.7, -0.4, 0.12), 0.42, 0.6, { rot: 0.05 * Math.sin(t * 4) });
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "grin"], [T_HEL + 0.4, "laugh"]), { prop: "phoneUp" }) }); flagAt(e, 0.42, 1.5, 0.9);
      for (let k = 0; k < 4; k++) P({ i: 2 + k, o: TOUR[k + 1], key: `t${k + 1}`, at: He(-2.2 + 1.4 * k, 0, 4.0 + 0.6 * (k % 2)), fo: stand(k % 2 ? "grin" : "smile", { prop: k === 2 ? "phoneUp" : null }) });
      birds(6, He(-8, 16, 28), 3, 0.7);
      break;
    }
    case 8: {
      // flying north over the snow forest
      const p = planeNorth(t);
      veh("plane", "#b8282e", p, Math.PI / 2, { roll: -0.08, s: 0.7 });
      break;
    }
    case 9: {
      // Santa Claus Village: Santa steps out and waves on "Santa"; the group cheers
      const sx: V3 = Sc(-0.1, 0, 6.6);
      P({ i: 30, o: SANTA, key: "santa", at: sx, fo: stand(ex<Expr>(t, [0, "smile"], [T_SANTA, "laugh"], [T_VIL, "grin"]), { wave: t > T_SANTA - 0.1 ? wv(0, 7) : undefined, headTilt: 0.04 }) });
      const e: V3 = Sc(-1.35, 0, 5.4);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "grin"], [T_SANTA + 0.2, "shock"], [T_SANTA + 0.9, "laugh"]), t > T_SANTA + 0.9 ? cheer(0) : { prop: "point" }) }); flagAt(e, -0.4, 1.5, 0.9);
      P({ i: 2, o: TOUR[6], key: "t6", at: Sc(1.05, 0, 5.6), fo: stand(ex<Expr>(t, [0, "smile"], [T_SANTA + 0.3, "laugh"]), cheer(1, 2.6)), scale: 0.85 });
      for (let k = 0; k < 6; k++) walker(10 + k, TOUR[k % 7], `t${k % 7}`, Sc(-14 + ((t * 1.2 + k * 5) % 28), 0, 3.2 + (k % 2) * 1.2), 1, 0, "smile", 1.5);
      snowfall(20);
      break;
    }
    case 10: {
      // over the Arctic Circle: the group steps across toward the lens; the escort holds up the certificate
      const z = -3.6 - 1.6 * clamp01((t - 28.4) / 2.0) * 3;
      const e: V3 = Sc(0.2, 0, Math.max(-8.6, z));
      walker(1, ESC, "esc", e, 0, -1, ex<Expr>(t, [0, "grin"], [T_CROSS + 0.5, "laugh"], [T_CERT, "proud"]), z > -8.6 ? 1.6 : 0, "stroll", 1, t > T_CERT - 0.2 ? "paperUp" : null);
      if (t < T_CERT - 0.2) flagAt(e, 0.42, 1.55);
      walker(2, TOUR[0], "t0", Sc(-1.3, 0, Math.max(-7.6, z + 1.2)), 0, -1, ex<Expr>(t, [0, "smile"], [T_CROSS + 0.8, "laugh"]), 1.6);
      walker(3, TOUR[5], "t5", Sc(1.5, 0, Math.max(-7.2, z + 1.6)), 0, -1, "grin", 1.6);
      walker(4, TOUR[2], "t2", Sc(-0.5, 0, Math.max(-6.4, z + 2.8)), 0, -1, "laugh", 1.6);
      { const k = pop(t, T_CERT - 0.1); if (k > 0) card(out, "cert", 600, 420, certificate, near(e, 1.0, 0.22, 0.75), 0.62 * Math.min(1, k), 0.43 * Math.min(1, k), { rot: 0.04 }); }
      if (t > T_CERT && t < T_CERT + 0.6) card(out, "stc", 420, 220, (p) => fxStars(p, (t - T_CERT) / 0.6), near(e, 1.95, 0, 0.6), 0.8, 0.42);
      snowfall(16);
      break;
    }
    case 11: {
      // the reindeer sledge: the herder walks beside, the escort and a tourist ride; a herd grazes beyond
      const x = rdX(t);
      animal("rd", 600, 520, reindeerT((t * 1.4) % 1, 1), Tr(x + 2.6, 0.04, 0), 2.3, 1, 0, 0.06, 1.2);
      card(out, "rope", 120, 40, (p) => p.stroke([[4, 20], [116, 20]], 6, "#3a2a1a"), Tr(x + 1.05, 0.75, 0), 1.3, 0.06);
      veh("sledge", "#a87848", Tr(x, 0.04, 0), Math.PI / 2);
      P({ i: 1, o: ESC, key: "esc", at: Tr(x + 0.2, 0.08, 0.1), blob: false, scale: 0.9, fo: { mode: "sit", expr: ex<Expr>(t, [0, "grin"], [T_REIN, "laugh"]), prop: "point" } });
      P({ i: 2, o: TOUR[4], key: "t4", at: Tr(x - 0.45, 0.08, 0.15), blob: false, scale: 0.9, fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile"], [T_SLEDGE, "laugh"]), wave: wv(1) } });
      walker(5, HERDER, "hd", Tr(x + 2.2, 0.04, -1.3), 1, 0, "smile", 1.6);
      for (let k = 0; k < 6; k++) animal("rd", 600, 520, reindeerT((t * 0.3 + k * 0.17) % 1, 0), Tr(-20 + 7 * k + (k % 2) * 3, 0, 14 + 3 * (k % 3)), 2.0, k % 2 ? 1 : -1, 0, 0.06, 0);
      spray(x - 0.8, 0.04, 0.1, 3, 1, 1.0);
      break;
    }
    case 12: {
      // night: the group walks out with headlamps on, the escort points up at the lights
      const z = huntZ(t);
      const ppl: [Outfit, string, number, number, number][] = [[ESC, "esc", 1, 0.1, 0], [TOUR[1], "t1", 2, -1.2, 1.0], [TOUR[0], "t0", 3, 1.3, 1.3], [TOUR[3], "t3", 4, -0.4, 2.3]];
      ppl.forEach(([o, key, i, xo, zo], k) => { const a = Fc(xo, 0, z + zo);
        walker(i, o, key, a, 0, -1, ex<Expr>(t, [0, k ? "smile" : "grin"], [T_HUNT + 0.2 * k, k % 2 ? "shock" : "laugh"]), 1.4, "stroll", 1, k === 0 && t > T_HUNT ? "point" : null);
        card(out, "hl", 80, 80, headlamp, near(a, 1.92, 0.02, 0.25), 0.18, 0.18, { soft: true }); });
      snowfall(18);
      break;
    }
    case 13: {
      // marshmallows over the fire under the lights
      const k = (t * 1.3) % 1;
      card(out, `flm${Math.round(k * 10)}`, 300, 400, flame(Math.round(k * 10) / 10), Fc(0, 0.85, 0), 1.2, 1.6);
      for (let i = 0; i < 10; i++) { const a = (t * 0.8 + i / 10) % 1; card(out, "spk", 60, 60, spark, Fc(Math.sin(i * 2.3) * 0.5 + 0.2 * a, 1.0 + 2.4 * a, Math.cos(i * 1.7) * 0.3), 0.05 * (1 - a) + 0.02, 0.05 * (1 - a) + 0.02); }
      const ppl: [Outfit, string, number, V3, Expr][] = [[ESC, "esc", 1, Fc(-0.9, 0.3, 0.9), ex<Expr>(t, [0, "grin"], [T_MARSH, "lick"], [T_FIRE, "laugh"])], [TOUR[0], "t0", 2, Fc(0.9, 0.3, 1.0), ex<Expr>(t, [0, "smile"], [T_MARSH + 0.3, "laugh"])], [TOUR[6], "t6", 3, Fc(0.1, 0.3, 1.9), "grin"]];
      ppl.forEach(([o, key, i, a, e2], j) => { P({ i, o, key, at: a, blob: false, scale: i === 3 ? 0.85 : 1, fo: { mode: "sit", expr: e2, prop: "point" } });
        card(out, `ms${t > T_FIRE ? 1 : 0}`, 180, 400, marshStick(t > T_FIRE ? 1 : 0), [lerp(a[0], Fc(0, 0, 0)[0], 0.45), 0.95, lerp(a[2], Fc(0, 0, 0)[2], 0.45)], 0.32, 0.72, { rot: (j - 1) * 0.5 }); });
      break;
    }
    case 14: {
      // the husky team gallops, the musher behind on the runners, the escort in the basket; snow sprays
      const x = hkX(t);
      for (let k = 0; k < 6; k++) { const row = Math.floor(k / 2), side = k % 2 ? 0.45 : -0.45; animal("hk", 420, 260, huskyT((t * 2.6 + k * 0.23) % 1), Tr(x + 3.4 + row * 1.5, 0.04, side), 0.95, 1, 0, 0.05, 0.5); }
      card(out, "line", 120, 40, (p) => p.stroke([[4, 20], [116, 20]], 6, "#c8323a"), Tr(x + 4.4, 0.35, 0), 4.6, 0.05);
      veh("dogsled", "#a87848", Tr(x, 0.04, 0), Math.PI / 2);
      P({ i: 1, o: ESC, key: "esc", at: Tr(x + 0.3, 0.1, 0.05), blob: false, scale: 0.9, fo: { mode: "sit", expr: ex<Expr>(t, [0, "grin"], [T_HUSK, "laugh"]), wave: 1 } });
      P({ i: 2, o: TOUR[1], key: "t1", at: Tr(x - 1.15, 0.05, 0.0), blob: false, fo: stand(ex<Expr>(t, [0, "grin"], [T_SNOW, "laugh"]), { prop: "point", tilt: 0.06 }) });
      spray(x - 1.2, 0.04, 0, 5, 1, 1.6);
      if (t > T_HUSK - 0.1 && t < T_HUSK + 0.6) card(out, "ml", 300, 200, motionL, Tr(x - 2.2, 0.9, -0.4), 1.8, 1.0);
      break;
    }
    case 15: {
      // Kirkenes: the fisher hauls a giant king crab up out of the ice hole and holds it high; the group gasps
      const up = smooth((t - 44.5) / 1.0);
      const cz: V3 = Kc(0.05, -0.5 + 1.72 * up + 0.03 * Math.sin(t * 5) * up, 0.75);
      card(out, "pot", 300, 300, pot, Kc(-1.0, 0.45, 0.3), 0.8, 0.8);
      if (up > 0.02) { card(out, `crab${q((t * 1.5) % 1, 12)}|${TK ? TINT : ""}`, 700, 520, crab(q((t * 1.5) % 1, 12)), cz, 1.5, 1.11);
        for (let k = 0; k < 4; k++) { const a = ((t * 1.3 + k / 4) % 1); card(out, `drp${Math.round(a * 6)}`, 40, 50, ladleDrop, [cz[0] + cam.right.x * (-0.45 + 0.3 * k), cz[1] - 0.45 - a * 1.0, cz[2] + cam.right.z * (-0.45 + 0.3 * k)], 0.06, 0.08); } }
      P({ i: 7, o: FISHER, key: "fs", at: Kc(1.0, 0.05, 1.25), fo: stand(ex<Expr>(t, [0, "stern"], [T_CRAB, "grin"], [T_KIRK, "laugh"]), { prop: "point", tilt: -0.06 * up }) });
      P({ i: 1, o: ESC, key: "esc", at: Kc(-1.25, 0.05, 1.0), fo: stand(ex<Expr>(t, [0, "smile"], [T_CRAB + 0.2, "shock"], [T_KIRK, "laugh"]), { prop: "phoneUp" }) }); flagAt(Kc(-1.25, 0.05, 1.0), -0.4, 1.5, 0.9);
      P({ i: 2, o: TOUR[2], key: "t2", at: Kc(-2.3, 0.05, 2.2), fo: stand(ex<Expr>(t, [0, "smile"], [T_CRAB + 0.4, "shock"]), {}) });
      veh("snowmob", "#c8323a", Kc(6, 0.05, 3), -0.4);
      if (t > T_CRAB && t < T_CRAB + 0.6) card(out, "stc", 420, 220, (p) => fxStars(p, (t - T_CRAB) / 0.6), [cz[0], cz[1] + 0.75, cz[2]], 0.9, 0.47);
      break;
    }
    case 16: {
      // the crab is lunch: a wooden platter of king crab legs, butter and lemon; the escort and the group dig in and laugh
      card(out, "crabpl2", 640, 400, crabPlate, Hu(2.8, 0.86, 2.3), 1.15, 0.72, { flat: true, rot: Math.PI });
      for (const [x, z] of [[1.85, 2.0], [3.75, 2.65]] as const) card(out, "cndl", 64, 130, candle, Hu(x, 0.96, z), 0.08, 0.16);
      for (const [x, z] of [[1.9, 2.7], [3.7, 2.0]] as const) card(out, "mug", 140, 120, mug, Hu(x, 0.865, z), 0.17, 0.15, { flat: true, rot: Math.PI });
      P({ i: 1, o: ESC, key: "esc", at: Hu(2.6, 0.35, 3.3), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "grin"], [T_YES, "laugh"], [T_LUNCH, "lick"]), prop: "point" } }); card(out, "flag", 220, 310, flagPH, Hu(2.2, 1.3, 3.3), 0.3, 0.42);
      P({ i: 2, o: TOUR[3], key: "t3", at: Hu(3.6, 0.35, 3.3), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile"], [T_LUNCH + 0.2, "laugh"]), prop: "cup" } });
      P({ i: 3, o: TOUR[4], key: "t4", at: Hu(1.7, 0.35, 3.3), blob: false, fo: { mode: "sit", expr: "grin", prop: "plate" } });
      if (t > T_LUNCH && t < T_LUNCH + 0.6) card(out, "stz", 420, 220, (p) => fxStars(p, (t - T_LUNCH) / 0.6), Hu(2.6, 1.9, 3.2), 0.7, 0.36);
      break;
    }
    case 17: {
      // the sauna: the escort ladles water onto the stones on "sauna", a cloud of steam rolls up; towels, red cheeks
      P({ i: 1, o: { ...TOWEL(1), hat: "beanie", cap: "#c8323a" }, key: "escT", at: Hu(-3.5, 0, 1.0), fo: stand(ex<Expr>(t, [0, "grin"], [T_SAUNA, "laugh"]), { prop: "ladle", tilt: t > T_SAUNA - 0.2 && t < T_SAUNA + 0.6 ? -0.12 : 0 }) });
      P({ i: 2, o: TOWEL(0), key: "tw0", at: Hu(-5.6, 0.45, 4.3), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile"], [T_SAUNA + 0.4, "relief"]) } });
      P({ i: 3, o: TOWEL(2), key: "tw2", at: Hu(-4.2, 1.05, 5.4), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile_closed"], [T_SAUNA + 0.6, "laugh"]) } });
      for (let k = 0; k < 5; k++) { const a = ((t - T_SAUNA + 0.1) * 0.8 + k * 0.2); if (a > 0 && a < 1) puff(`stm${k}`, Hu(-4.6 + 0.3 * Math.sin(k), 1.1 + 1.6 * a, 1.6), a, 1, 1.6); }
      for (let k = 0; k < 2; k++) { const a = ((t * 0.5 + k * 0.5) % 1); puff(`stw${k}`, Hu(-4.6, 1.0 + a, 1.6), a, 1, 0.8); }
      if (t > T_SAUNA - 0.3 && t < T_SAUNA + 0.2) card(out, "drp", 40, 50, ladleDrop, Hu(-4.3, 1.3 - (t - T_SAUNA + 0.3) * 1.5, 1.4), 0.06, 0.08);
      break;
    }
    case 18: {
      // the snowmobile races past: the escort driving, a tourist behind; snow spray and speed lines
      const x = smX(t);
      veh("snowmob", "#2a5aa8", Tr(x, 0.04, 0), Math.PI / 2, { roll: 0.04 * Math.sin(t * 9) });
      P({ i: 1, o: ESC, key: "esc", at: Tr(x + 0.1, 0.44, 0.05), blob: false, scale: 0.9, fo: { mode: "sit", expr: ex<Expr>(t, [0, "grin"], [T_RACE, "laugh"]), prop: "point" } }); flagAt(Tr(x - 0.4, 0.4, 0), -0.1, 1.5, 0.9);
      P({ i: 2, o: TOUR[0], key: "t0", at: Tr(x - 0.55, 0.5, 0.0), blob: false, scale: 0.9, fo: { mode: "sit", expr: ex<Expr>(t, [0, "shock"], [T_SNOWMO, "laugh"]), wave: 1 } });
      spray(x - 1.4, 0.04, 0, 6, 1, 2.0);
      if (t > T_RACE + 0.1 && t < T_RACE + 1.0) card(out, "ml", 300, 200, motionL, Tr(x - 2.8, 0.9, -0.3), 2.4, 1.3);
      break;
    }
    case 19: {
      // the Icehotel: the group walks in through the glowing door, then gasps at the ice hall
      const zz = -10.5 + 1.9 * (t - 54.87);
      walker(1, ESC, "esc", Ih(0.6, 0, Math.min(11, zz + 6)), 0, 1, ex<Expr>(t, [0, "grin"], [T_ICE, "shock"], [T_ICE + 0.8, "laugh"]), 1.4); flagAt(Ih(0.6, 0, Math.min(11, zz + 6)), 0.4, 1.5, 0.9);
      walker(2, TOUR[1], "t1", Ih(-0.8, 0, Math.min(12.5, zz + 7.5)), 0, 1, ex<Expr>(t, [0, "smile"], [T_ICE + 0.3, "shock"]), 1.4);
      walker(3, TOUR[4], "t4", Ih(1.4, 0, Math.min(14, zz + 9)), 0, 1, "grin", 1.4, "stroll", 1, "phoneUp");
      snowfall(10);
      break;
    }
    case 20: {
      // chasing the lights again: the group runs from the bus up the bank, arms up
      veh("bus", "#1e5a8a", Tr(53, 0.04, 1.2), Math.PI / 2);
      const run2 = clamp01((t - 58.7) / 1.4);
      const ppl: [Outfit, string, number, number, number][] = [[ESC, "esc", 1, 60.6, 4.6], [TOUR[2], "t2", 2, 62.2, 5.4], [TOUR[5], "t5", 3, 59.2, 5.8], [TOUR[0], "t0", 4, 61.4, 6.6]];
      ppl.forEach(([o, key, i, x, z], k) => { const a = Tr(lerp(57.4 + k * 0.4, x, run2), 0.04 + 0.6 * run2 * clamp01((z - 3) / 4), lerp(1.4, z, run2));
        if (run2 < 1) walker(i, o, key, a, 1, 1, "laugh", 2.6, "march"); else P({ i, o, key, at: a, fo: stand(ex<Expr>(t, [0, "laugh"], [T_AGAIN + 0.2 * k, k % 2 ? "shock" : "laugh"]), cheer(k, 2.0)) }); });
      break;
    }
    case 21: {
      // Abisko: a selfie with Lapporten behind; the flash on "photos"
      const e: V3 = Ab(-0.9, 0, -0.6);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "grin"], [T_PHOTO, "laugh"], [T_ABI, "proud"]), { prop: "phoneUp" }) });
      P({ i: 2, o: TOUR[4], key: "t4", at: Ab(0.25, 0, -0.9), fo: stand(ex<Expr>(t, [0, "smile"], [T_PHOTO + 0.2, "laugh"]), { wave: wv(2, 7) }) });
      P({ i: 3, o: TOUR[3], key: "t3", at: Ab(1.25, 0, -0.5), fo: stand("grin", { prop: "point" }) });
      for (const t0 of [T_PHOTO + 0.1, T_ABI + 0.3]) if (t > t0 && t < t0 + 0.18) card(out, "fl", 300, 300, flashStar, near(e, 1.9, 0.25, 0.4), 0.4, 0.4);
      break;
    }
    case 22: {
      // the Narvik cable car climbs over the town; the escort points out over the fjord
      const c = cabPos(t);
      veh("cable", "#c8323a", c, Math.atan2(NT[0] - NB[0], NT[2] - NB[2]));
      P({ i: 1, o: ESC, key: "esc", at: [c[0] - 0.75, c[1] - 0.9, c[2] - 0.55], blob: false, scale: 0.82, fo: stand(ex<Expr>(t, [0, "grin"], [T_CABLE, "laugh"], [T_NARV, "proud"]), { prop: "point" }) });
      P({ i: 2, o: TOUR[5], key: "t5", at: [c[0] + 0.55, c[1] - 0.9, c[2] - 0.8], blob: false, scale: 0.8, fo: stand(ex<Expr>(t, [0, "shock"], [T_CABLE + 0.4, "laugh"]), { prop: "phoneUp" }) });
      birds(4, [c[0] - 8, c[1] + 4, c[2] + 10], 2, 0.8);
      break;
    }
    case 23: {
      // the Royal Palace: the guard marches by his box; the escort photobombs with the flag
      const gx = 8.2 + 0.9 * Math.sin((t - 66.4) * 0.9);
      walker(8, GUARD, "gu", Pa(gx, 0, 19.9), Math.cos((t - 66.4) * 0.9) >= 0 ? 1 : -1, 0, "stern", 1.6, "march");
      const e: V3 = Pa(9.8, 0, 18.0);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "grin"], [T_PALACE, "laugh"]), { prop: "phoneUp", headTilt: 0.06 }) }); flagAt(e, 0.4, 1.5, 0.9);
      for (let k = 0; k < 4; k++) walker(20 + k, TOUR[(k + 2) % 7], `t${(k + 2) % 7}`, Pa(-2 + ((t * 1.3 + k * 4) % 18), 0, 24 + (k % 2) * 2), 1, 0, "smile", 1.5);
      birds(5, Pa(-10, 24, 36), 4, 1.0);
      break;
    }
    case 24: {
      // Akershus: the group strolls below the walls; the escort points up at the towers
      const x = -4 + 1.2 * (t - 68.93);
      walker(1, ESC, "esc", Ak(x, 0, 2.4), 1, 0, ex<Expr>(t, [0, "grin"], [T_AKER, "laugh"]), 1.5, "stroll", 1, "point"); flagAt(Ak(x, 0, 2.4), 0.4, 1.5, 0.9);
      walker(2, TOUR[0], "t0", Ak(x - 1.3, 0, 3.4), 1, 0, "smile", 1.5);
      walker(3, TOUR[3], "t3", Ak(x - 2.4, 0, 2.2), 1, 0, "grin", 1.5, "stroll", 1, "phoneUp");
      break;
    }
    case 25: {
      // the Opera House: the group climbs the white roof
      for (let k = 0; k < 4; k++) { const z = 1.0 + 1.2 * (t - 70.43) + 1.1 * k, x = 1.2 + 1.1 * k - 0.6 * (k % 2);
        walker(k + 1, k ? TOUR[k] : ESC, k ? `t${k}` : "esc", Op(x, Math.max(0, (z + 4) * 10 / 44), z), 0.2, 1, k ? "grin" : "laugh", 1.5); }
      birds(4, Op(-6, 10, 20), 3, 0.7);
      break;
    }
    case 26: {
      // Vigeland: the group copies a granite statue's pose under the monolith
      const k = (t * 1.2) % 1;
      P({ i: 1, o: ESC, key: "esc", at: Vg(-0.9, 0, -4.2), fo: stand(ex<Expr>(t, [0, "grin"], [T_VIGE, "proud"]), { wave: 1, lift: 1.2, headTilt: 0.1 } as Partial<FrontOpts>) });
      P({ i: 2, o: TOUR[1], key: "t1", at: Vg(0.4, 0, -4.8), fo: stand(ex<Expr>(t, [0, "smile"], [T_VIGE + 0.3, "laugh"]), { prop: "phoneUp" }) });
      P({ i: 3, o: TOUR[6], key: "t6", at: Vg(1.4, 0, -4.0), scale: 0.85, fo: stand("laugh", { mode: "dance", phase: q(k, 12), wave: 1 } as Partial<FrontOpts>) });
      break;
    }
    case 27: {
      // shopping: the group walks out of the street laden with bags; shop windows glow
      const z = shopZ(t);
      const ppl: [Outfit, string, number, number, number, string][] = [[ESC, "esc", 1, 0.2, 0, "#c8323a"], [TOUR[4], "t4", 2, -1.2, 0.9, "#f0c040"], [TOUR[2], "t2", 3, 1.4, 1.2, "#3ab0c8"], [TOUR[5], "t5", 4, -0.3, 2.2, "#2a7a5a"]];
      ppl.forEach(([o, key, i, xo, zo, bc], k) => { const a = Sh(xo, 0.04, z + zo);
        walker(i, o, key, a, 0, -1, ex<Expr>(t, [0, "grin"], [T_SHOP + 0.15 * k, k % 2 ? "laugh" : "proud"]), 1.5, "stroll", 1, "bag");
        card(out, `bag${k}`, 160, 240, bag(bc), near(a, 0.55, k % 2 ? -0.38 : 0.38, 0.12), 0.32, 0.48); });
      snowfall(16);
      break;
    }
    case 28: {
      // home to Cebu: the airliner touches down
      const [x, y, pitch] = planeLand(t);
      veh("plane", "#b8282e", Ai(x, y, -40), Math.PI / 2, { pitch });
      if (y < 0.2) for (let k = 0; k < 3; k++) { const age = (t * 3 + k / 3) % 1; if (age < 1) card(out, `smk${Math.round(age * 6)}`, 300, 300, snowPuff(Math.round(age * 6) / 6), Ai(x - 4 - 3 * age, 0.4, -40 + (k % 2 ? 5 : -5)), 2 + 2 * age, 2 + 2 * age, { soft: true }); }
      break;
    }
    case 29: {
      // the glass roof cabin at night; inside, two travellers sit up in bed and gaze at the sky through the glass
      P({ i: 1, o: ESC, key: "esc", at: Cb(-0.48, -0.42, 1.75), blob: false, fo: stand(ex<Expr>(t, [0, "smile"], [T_SKY, "shock"], [T_BED, "laugh"]), { prop: t > T_SKY ? "point" : null, headTilt: -0.05 }) });
      P({ i: 2, o: TOUR[0], key: "t0", at: Cb(0.5, -0.42, 1.8), blob: false, fo: stand(ex<Expr>(t, [0, "smile_closed"], [T_SKY + 0.3, "shock"], [T_BED + 0.2, "grin"]), {}) });
      snowfall(12);
      break;
    }
    case 30: {
      // the route map: the international flight in from Cebu, Helsinki to Rovaniemi, the road north, Narvik to Oslo
      const k0 = clamp01((t - T_INTL) / 1.2), k1 = clamp01((t - T_HELS2) / 0.8), k2 = clamp01((t - T_ROV2 + 0.2) / 1.2), k3 = clamp01((t - T_NARV2) / 0.9);
      card(out, `map${q(k0, 10)}_${q(k1, 8)}_${q(k2, 14)}_${q(k3, 8)}`, 900, 620, routeMap(k0, k1, k2, k3), Of(-1.1, 2.15, 5.94), 2.6, 1.79, { yaw: Math.PI });
      P({ i: 1, o: ESC, key: "esc", at: Of(0.75, 0, 5.0), fo: stand(ex<Expr>(t, [0, "smile"], [T_INCL, "grin"], [T_INTL, "proud"], [T_OSLO2, "laugh"]), { prop: "point", headTilt: -0.04 }) }); flagAt(Of(0.75, 0, 5.0), 0.4, 1.5, 0.9);
      P({ i: 2, o: TOUR[3], key: "t3", at: Of(0.9, 0, 1.0), fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile"], [T_HELS2, "grin"]) }, blob: false });
      break;
    }
    case 31: {
      // nine hotel nights: the log hotel at golden hour, smoke from the chimney, travellers roll their cases in
      for (let k = 0; k < 4; k++) { const a = ((t * 0.5 + k / 4) % 1); puff(`chm${k}`, Lh(5.6 + 0.6 * a, 12.6 + 2.6 * a, 3.6), a, 1, 2.2); }
      for (let k = 0; k < 3; k++) { const x = -5 + 1.4 * (t - 87.67) + 1.6 * k; walker(10 + k, TOUR[k + 1], `t${k + 1}`, Lh(x, 0, -3.6 - 0.5 * (k % 2)), 1, 0, "smile", 1.5); card(out, `cs${k}`, 160, 250, suitcase(["#c8323a", "#2a7ac8", "#f0c040"][k]), Lh(x - 0.5, 0.3, -3.5 - 0.5 * (k % 2)), 0.36, 0.56); }
      snowfall(14);
      break;
    }
    case 32: {
      // meals as specified: creamy salmon soup, reindeer stew with mash and lingonberries, a bread basket, coffee; the waiter serves
      card(out, "soup2", 300, 220, bowl("salmon"), Hu(2.52, 0.865, 2.45), 0.42, 0.31, { flat: true, rot: Math.PI });
      card(out, "stew2", 300, 220, bowl("stew"), Hu(3.08, 0.865, 2.45), 0.42, 0.31, { flat: true, rot: Math.PI });
      card(out, "bread2", 260, 160, bread, Hu(2.8, 0.87, 2.62), 0.28, 0.17, { flat: true, rot: Math.PI });
      for (const [x, z] of [[1.85, 2.7], [3.75, 2.75]] as const) card(out, "mug", 140, 120, mug, Hu(x, 0.865, z), 0.17, 0.15, { flat: true, rot: Math.PI });
      for (const [x, z] of [[1.8, 2.0], [3.8, 2.0]] as const) card(out, "cndl", 64, 130, candle, Hu(x, 0.96, z), 0.08, 0.16);
      P({ i: 1, o: ESC, key: "esc", at: Hu(2.25, 0.35, 3.3), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "grin"], [T_MEALS + 0.2, "lick"]), prop: "cup" } });
      P({ i: 2, o: TOUR[2], key: "t2", at: Hu(3.3, 0.35, 3.3), blob: false, fo: { mode: "sit", expr: "laugh", prop: "cup" } });
      P({ i: 9, o: WAITER, key: "wt", at: Hu(4.3, 0, 2.3), fo: stand("smile", { prop: "plate" }) });
      break;
    }
    case 33: {
      // all tours and entrances: the escort hands tickets to the group at the Icehotel door
      const e: V3 = Ih(0.9, 0, -4.4);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_TOURS, "grin"]), { prop: "paperUp" }) });
      card(out, "tix", 340, 200, ticket, near(e, 1.55, -0.35, 0.3), 0.45, 0.26);
      for (let k = 0; k < 3; k++) P({ i: 2 + k, o: TOUR[k * 2], key: `t${k * 2}`, at: Ih(-0.6 - 1.1 * k, 0, -4.9 - 0.5 * k), fo: stand(ex<Expr>(t, [0, "smile"], [T_TOURS + 0.3 + 0.2 * k, "laugh"]), { wave: k === 0 ? wv(k) : undefined }) });
      snowfall(10);
      break;
    }
    case 34: {
      // close: the English-speaking guide says hello; our Filipino escort lifts the flag
      const g: V3 = He(5.0, 0, -8.4), e: V3 = He(6.75, 0, -8.6);
      P({ i: 6, o: GUIDE, key: "gd", at: g, fo: stand(ex<Expr>(t, [0, "smile"], [T_ENG, "grin"]), { wave: t > T_ENG && t < T_FIL ? wv(0) : undefined }) });
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_FIL, "proud"], [T_FIL + 0.9, "laugh"]), { prop: t > T_FIL - 0.2 ? "paperUp" : "point" }) });
      if (t > T_FIL - 0.2) flagAt(e, 0.3, 1.95 + 0.1 * clamp01((t - T_FIL) / 0.3), 1.05); else flagAt(e, 0.42, 1.5, 1.0);
      if (t > T_FIL + 0.6 && t < T_FIL + 1.2) card(out, "stz", 420, 220, (p) => fxStars(p, (t - T_FIL - 0.6) / 0.6), near(e, 2.3, 0, 0.3), 0.8, 0.42);
      snowfall(12);
      break;
    }
    case 35: {
      // the office: the escort reveals the price on the board
      const pk = t < T_5588 - 0.05 ? 0 : pop(t, T_5588 - 0.05);
      card(out, `pb${q(pk, 8)}`, 600, 780, priceBoard(Math.min(1.25, pk)), Of(-2.6, 1.45, 3.27), 1.15, 1.5, { yaw: Math.PI });
      const e: V3 = Of(-3.45, 0, 2.8);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_PRICES, "grin"], [T_5588, "proud"], [T_40, "laugh"]), { prop: "point", headTilt: 0.04 }) });
      if (t > T_5588 && t < T_5588 + 0.7) card(out, "stp", 420, 220, (p) => fxStars(p, (t - T_5588) / 0.7), Of(-2.6, 1.9, 3.3), 1.0, 0.52);
      P({ i: 7, o: TOUR[3], key: "t3", at: Of(1.0, 0, -0.3), fo: { mode: "sit", expr: ex<Expr>(t, [0, "neutral"], [T_5588 + 0.3, "shock"], [T_DOLL + 0.4, "grin"]) }, blob: false });
      break;
    }
    case 36: {
      // at least 20: travellers stream in and fill the snow in front of the hotel; the escort holds up MIN. 20
      const n = Math.min(22, Math.floor(4 + 18 * clamp01((t - 102.1) / 1.6)));
      for (let i = 0; i < n; i++) { const r = Math.floor(i / 7), c = i % 7, x = (c - 3) * 1.05 + (r % 2 ? 0.5 : 0), z = -7.6 + r * 1.0;
        const arrive = clamp01((t - 102.1 - i * 0.07) / 0.5), sx = x + (c < 3 ? -8 : 8) * (1 - arrive);
        if (arrive < 1) walker(40 + i, TOUR[(i * 3) % 7], `t${(i * 3) % 7}`, Lh(sx, 0, z), c < 3 ? 1 : -1, 0, "smile", 2.0);
        else P({ i: 40 + i, o: TOUR[(i * 3) % 7], key: `t${(i * 3) % 7}`, at: Lh(x, 0, z), fo: stand(t > T_20 ? (i % 3 ? "laugh" : "grin") : "smile", t > T_20 && i % 2 ? cheer(i, 2.0) : {}) }); }
      const e: V3 = Lh(0.2, 0, -8.8);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "grin"], [T_20, "proud"], [T_RUN, "laugh"]), { prop: "paperUp" }) });
      { const k = pop(t, T_20 - 0.1); if (k > 0) card(out, "plc", 400, 310, placard, near(e, 2.15, 0.1, 0.2), 0.8 * Math.min(1.1, k), 0.62 * Math.min(1.1, k)); }
      break;
    }
    case 37: {
      // top-down on the desk: the NOT INCLUDED card ticked item by item; a water bottle and the passport beside it
      const k = t < T_VISA ? 0 : t < T_TIPS ? 1 : t < T_INS ? 2 : t < T_WATER ? 3 : t < T_TAXES ? 4 : 5;
      card(out, `ni${k}`, 500, 760, notIncl(k), Of(-0.2, 0.885, 2.38), 0.5, 0.76, { flat: true, rot: Math.PI + 0.06 });
      card(out, "pass", 260, 360, passport, Of(-0.8, 0.886, 2.3), 0.26, 0.36, { flat: true, rot: Math.PI - 0.3 });
      card(out, "btl", 140, 320, bottle, Of(0.34, 0.888, 2.22), 0.14, 0.32, { flat: true, rot: Math.PI + 0.5 });
      if (t > T_EXTRA && t < T_EXTRA + 0.6) card(out, "ste", 420, 220, (p) => fxStars(p, (t - T_EXTRA) / 0.6), Of(-0.2, 0.95, 2.38), 0.5, 0.26, { flat: true, rot: Math.PI });
      break;
    }
    case 38: {
      // the storm: snow howls across the trail; the snowmobiles wait, the huskies curl up; the escort shrugs
      veh("snowmob", "#c8323a", Tr(-2.4, 0.04, 1.4), Math.PI / 2 + 0.3); veh("snowmob", "#2a5aa8", Tr(1.8, 0.04, 2.6), Math.PI / 2 - 0.2);
      P({ i: 1, o: ESC, key: "esc", at: Tr(0.6, 0.04, -1.0), fo: stand(ex<Expr>(t, [0, "nervous"], [T_WEATHER, "grin"]), { wave: 1, tilt: 0.05 * Math.sin(t * 6) }) });
      P({ i: 2, o: TOUR[1], key: "t1", at: Tr(-0.9, 0.04, 0.0), fo: stand(ex<Expr>(t, [0, "shock"], [T_WEATHER + 0.2, "laugh"]), {}) });
      for (let k = 0; k < 3; k++) animal("hk", 420, 260, huskyT(0.25), Tr(3.6 + 1.0 * k, 0.04, 0.3 + 0.6 * k), 0.85, -1, 0, 0.05, 0.4);
      snowfall(90, 1);
      for (let k = 0; k < 7; k++) { const a = ((t * 0.45 + k / 7) % 1); card(out, `gust${Math.round(a * 8)}`, 300, 300, snowPuff(0.15 + 0.5 * Math.abs(a - 0.5)), Tr(14 - 30 * a, 0.6 + 1.6 * (k % 3), 2 + 4 * (k % 4)), 7, 5, { soft: true }); }
      break;
    }
    case 39: {
      // low key: the seat chart fills; the last seats blink; the escort looks to camera
      const k = lerp(0.78, 0.92, clamp01((t - T_SEATS) / 0.6));
      card(out, `sc${q(k, 36)}${Math.floor(t * 4) % 2}`, 640, 480, seatChart(k, Math.floor(t * 4) % 2 === 0), Of(2.4, 2.25, 5.92), 1.7, 1.28, { yaw: Math.PI });
      P({ i: 1, o: ESC, key: "esc", at: Of(2.55, 0, 4.2), fo: stand(ex<Expr>(t, [0, "nervous"], [T_LIMITED, "shock"], [T_CEBU3, "grin"]), { prop: "point", headTilt: -0.06 }) });
      break;
    }
    case 40: {
      // the storefront in Cebu: jeepneys pass, travellers walk in, the escort waves them through the door
      veh("jeepney", "#d8dce4", Fr(-7.5, 0, 1.6), Math.PI / 2);
      veh("jeepney", "#f4e8c8", Fr(-40 + 9 * (t - 114), 0, -2.2), Math.PI / 2);
      const e: V3 = Fr(1.6, 0.18, 4.6);
      P({ i: 1, o: { ...ESC, hat: "beanie" }, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "smile"], [T_INQ, "grin"], [T_BIYAHE, "proud"]), { wave: wv(0, 6) }) }); flagAt(e, -0.36, 1.5, 0.9);
      for (let k = 0; k < 5; k++) { const x = -14 + ((t - 114) * 1.4 + k * 2.6); if (x < 0.4) walker(10 + k, TOUR[(k + 1) % 7], `t${(k + 1) % 7}`, Fr(x, 0.18, 4.2 + 0.4 * (k % 2)), 1, 0, k % 2 ? "grin" : "smile", 1.6); }
      if (t > T_BIYAHE && t < T_BIYAHE + 0.8) card(out, "sts", 420, 220, (p) => fxStars(p, (t - T_BIYAHE) / 0.8), Fr(0, 4.6, 5.8), 3.2, 1.6);
      break;
    }
    case 41: {
      // finale: the escort's face lit green, eyes up; then everyone under the dancing lights
      const e: V3 = Cb(0.6, 0, -5.6);
      P({ i: 1, o: ESC, key: "esc", at: e, fo: stand(ex<Expr>(t, [0, "soft"], [T_LIGHTS, "shock"], [T_SEE, "smile"], [T_EYES, "laugh"]), { headTilt: -0.08, prop: t > T_SEE ? "point" : null }) });
      const ppl: [Outfit, string, number, number, number][] = [[TOUR[0], "t0", 2, -1.0, -4.4], [TOUR[3], "t3", 3, 1.9, -4.2], [TOUR[4], "t4", 4, -2.2, -3.4], [TOUR[6], "t6", 5, 2.8, -3.2]];
      ppl.forEach(([o, key, i, x, z], k) => P({ i, o, key, at: Cb(x, 0, z), scale: i === 5 ? 0.85 : 1, fo: stand(ex<Expr>(t, [0, "smile"], [T_LIGHTS + 0.2 * k, k % 2 ? "shock" : "laugh"]), k % 2 ? { prop: "point" } : cheer(k, 1.6)) }));
      snowfall(24);
      break;
    }
  }
  void aur;
  return out;
};
export { FPS };
