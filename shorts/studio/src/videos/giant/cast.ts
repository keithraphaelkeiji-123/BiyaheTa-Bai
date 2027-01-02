// "The Cardiff Giant" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, PIT, Fm, Sh, Mu, Ct, St, Md, lowerY, wagonX, T_AFAKE, T_BAND, T_BIBLE, T_CHARGED, T_COMING, T_CONF, T_COPY, T_COURT, T_COUSIN, T_CROWDS, T_DOLLARS, T_EARLIER, T_FAKE2, T_FIFTY, T_FIFTYK, T_FINE, T_FOOL, T_GIANT, T_GYPSUM, T_HIT, T_HULL, T_JUDGE, T_LOOK, T_MAN, T_MUSEUMS, T_NO, T_OFFERED, T_PAY, T_PETR, T_REAL, T_SUED, T_SWEAR, T_TEN, T_THEIRS, T_THEM, T_TWO, T_WELL } from "./story";
import * as TT from "./story";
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

export type Kind = "giant" | "tripod" | "wagon" | "buggy" | "bandwagon" | "drape" | "block";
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



// ---------------- our cast (all original) ----------------
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067"];
/** our lead: George Hull, a tall cigar maker in a black fedora and a long plum coat */
const HULL: Outfit = { jacket: "#4a2e44", pants: "#2a2a30", boots: "#1a1a1a", hat: "fedora", cap: "#1e1a1e", skin: SK[0], moustache: "#3a2418", buttons: "#c8a040" };
/** P. T. Barnum: stout, black top hat, red waistcoat buttons, gold watch chain (belt) */
const BARNUM: Outfit = { jacket: "#2a2a3a", pants: "#4a4a56", boots: "#1a1a1a", hat: "tophat", skin: SK[1], buttons: "#e0b040", sash: "#c8323a", build: "stout" };
const NEWELL: Outfit = { jacket: "#3a5a8a", pants: "#5a4a32", boots: "#3a2a1a", hat: "cap", cap: "#7a5a3a", skin: SK[1], moustache: "#6a4a2a", build: "stout" };
const OWNER: Outfit = { jacket: "#5a4a3a", pants: "#3a3a40", boots: "#1a1a1a", hat: "fedora", cap: "#6a5a4a", skin: SK[0], moustache: "#8a8a8a", buttons: "#c8a040", build: "stout" };
const DIG = (v: number): Outfit => ({ jacket: v ? "#b8823a" : "#8a3a2e", pants: v ? "#3a4a6a" : "#5a4a3a", boots: "#2a2020", hat: "cap", cap: v ? "#4a4a3a" : "#6a3a2a", skin: SK[v ? 2 : 0], moustache: v ? undefined : "#4a2e1e", belt: "#3a2a1a" });
const PREACH: Outfit = { jacket: "#1e1e26", pants: "#1e1e26", boots: "#1a1a1a", hat: "hair", hair: "#d8d8d8", skin: SK[0], buttons: "#f4f0e4" };
const PROF: Outfit = { jacket: "#6a5a42", pants: "#3a3a40", boots: "#1a1a1a", hat: "tophat", skin: SK[2], moustache: "#e8e8e8" };
const JUDGE: Outfit = { jacket: "#16161c", pants: "#16161c", boots: "#1a1a1a", hat: "hair", hair: "#eeeeee", skin: SK[1], moustache: "#eeeeee", buttons: "#16161c", build: "stout" };
const FOLK: Outfit[] = [
  { jacket: "#8a3a4a", dress: "#8a3a4a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#5a3a22", skin: SK[0] },
  { jacket: "#3a4a6a", pants: "#4a3a2a", boots: "#2a2020", hat: "tophat", skin: SK[1], moustache: "#3a2a20" },
  { jacket: "#4a6a4a", dress: "#4a6a4a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#c89a50", skin: SK[2] },
  { jacket: "#6a4a2a", pants: "#3a3a46", boots: "#2a2020", hat: "fedora", cap: "#4a3a2a", skin: SK[3] },
  { jacket: "#7a6a9a", dress: "#7a6a9a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#2a1e1a", skin: SK[1] },
  { jacket: "#2a3a3a", pants: "#5a5a5a", boots: "#1a1a1a", hat: "cap", cap: "#2a2a30", skin: SK[0], moustache: "#8a6a3a" },
  { jacket: "#a86a3a", pants: "#3a3a46", boots: "#2a2020", hat: "hair", hair: "#e0c070", skin: SK[0], build: "kid" },
];
const MOD: Outfit[] = [
  { jacket: "#e8503a", pants: "#2a3a6a", boots: "#f0f0f0", hat: "hair", hair: "#3a2a20", skin: SK[1] },
  { jacket: "#3ab0c8", pants: "#3a3a46", boots: "#f0f0f0", hat: "long", hair: "#c89a50", skin: SK[0] },
  { jacket: "#f0c040", pants: "#4a5a8a", boots: "#2a2a2a", hat: "hair", hair: "#1e1a18", skin: SK[3], build: "kid" },
  { jacket: "#6a9a4a", pants: "#2a2a30", boots: "#f0f0f0", hat: "cap", cap: "#c8323a", skin: SK[2] },
];
const GYP = "#c4bcac", GYP2 = "#e0d8ca";

// ---- drawings ----
/** the Bible giant in a thought bubble: a huge man with a club over tiny houses */
const bibleGiant = (p: Pen) => { p.poly([[40, 330], [460, 330], [460, 360], [40, 360]], "#8ab85a", 0);
  for (let k = 0; k < 4; k++) { const x = 70 + k * 60; p.poly([[x, 330], [x + 40, 330], [x + 40, 300], [x + 20, 284], [x, 300]], "#e8d0a0", 4); }
  p.ell(360, 110, 46, 52, "#f5c9a0", 6); p.poly([[310, 160], [410, 160], [430, 300], [290, 300]], "#7a5a3a", 6); p.stroke([[300, 300], [290, 340]], 18, "#5a3a2a"); p.stroke([[420, 300], [430, 340]], 18, "#5a3a2a");
  p.stroke([[410, 180], [460, 110]], 16, "#f5c9a0"); p.poly([[450, 40], [480, 40], [470, 130], [455, 130]], "#6a4a2a", 5);
  p.dot(345, 104, 6); p.dot(375, 104, 6); p.stroke([[345, 135], [375, 135]], 5); };
/** a black Bible with a gold cross, 200 x 260 */
const bible = (p: Pen) => { p.poly([[20, 20], [180, 14], [186, 244], [24, 250]], "#1e1a22", 8); p.poly([[34, 26], [44, 26], [46, 244], [36, 244]], "#c8a040", 0);
  p.stroke([[110, 70], [110, 170]], 12, "#e0b040"); p.stroke([[80, 105], [140, 105]], 12, "#e0b040"); };
/** a clod of earth flung by the pick */
const clod = (p: Pen) => { p.ell(60, 60, 44, 34, "#6a4a30", 6); p.ell(48, 50, 14, 10, "#8a6a46", 0); };
/** a silver half-dollar */
const coin = (p: Pen) => { p.ell(60, 60, 52, 52, "#d8dce2", 7); p.ell(60, 60, 36, 36, "#b8bec8", 3); p.stroke([[48, 50], [72, 70]], 5, "#8a909a"); };
/** sparks off the stone */
const sparks = (k: number) => (p: Pen) => { for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.1 + 0.8 * i / 8), r0 = 30 + 40 * k, r1 = r0 + 90 * (1 - k * 0.5); p.stroke([[150 + r0 * Math.cos(a), 150 + r0 * Math.sin(a)], [150 + r1 * Math.cos(a), 150 + r1 * Math.sin(a)]], 9, i % 2 ? "#fff3b0" : "#ffd060"); } };
/** a stone chip */
const chip = (p: Pen) => p.poly([[10, 40], [40, 8], [70, 30], [50, 66], [18, 60]], "#efe9dd", 5);
/** a cigar with a glowing tip, 200 x 60 */
const cigar = (p: Pen) => { p.poly([[10, 22], [170, 18], [178, 30], [170, 42], [10, 38]], "#6a3a1e", 4); p.ell(182, 30, 10, 12, "#ff7a2a", 0); p.stroke([[40, 20], [40, 40]], 4, "#c8a040"); };
/** a wisp of cigar smoke */
const smoke = (k: number) => (p: Pen) => { const pts: [number, number][] = []; for (let j = 0; j < 12; j++) pts.push([100 + 26 * Math.sin(j * 0.9 + k * 6), 280 - j * 22]); p.stroke(pts, 14 - 6 * k, "#d8d4e0"); };
/** a hanging lantern, 160 x 240 */
const lantern = (p: Pen) => { p.stroke([[80, 10], [80, 50]], 6); p.poly([[40, 50], [120, 50], [110, 70], [50, 70]], "#2a2a26", 5); p.poly([[50, 70], [110, 70], [116, 190], [44, 190]], "#ffd060", 6);
  p.ell(80, 130, 18, 34, "#fff6c8", 0); p.poly([[36, 190], [124, 190], [124, 214], [36, 214]], "#2a2a26", 5); };
/** a rope segment (vertical), 40 x 400 */
const rope = (p: Pen) => p.stroke([[20, 0], [20, 400]], 12, "#b8945a");
/** the ledger page: rows of cost lines, then the total (k = how much of the total is written) */
const ledger = (k: number) => (p: Pen) => { p.poly([[10, 10], [590, 10], [590, 410], [10, 410]], "#f2e8cc", 8); p.stroke([[300, 14], [300, 406]], 4, "#c8b890");
  const rows = ["block of gypsum", "freight", "carving", "acid & ink", "rail to Cardiff"];
  p.g.fillStyle = "#3a2a5a"; p.g.font = "italic bold 34px serif"; p.g.textBaseline = "middle"; p.g.textAlign = "left";
  rows.forEach((r, i) => { p.g.fillText(r, 330, 50 + i * 52); p.stroke([[320, 74 + i * 52], [570, 74 + i * 52]], 2, "#9aa0c0"); });
  for (let i = 0; i < 8; i++) p.stroke([[40, 50 + i * 42], [260, 50 + i * 42 + 6 * Math.sin(i)]], 4, "#9a8a7a");
  if (k > 0) { const s = "$2,600"; p.g.fillStyle = "#b8282e"; p.g.font = "bold 92px serif"; p.g.textAlign = "center"; p.g.fillText(s.slice(0, Math.max(1, Math.round(k * s.length))), 450, 345); }
  if (k >= 1) { p.g.strokeStyle = "#b8282e"; p.g.lineWidth = 7; p.g.beginPath(); p.g.ellipse(450, 345, 140, 58, -0.05, 0, 7); p.g.stroke(); } };
/** a fan of dollar bills */
const bills = (p: Pen) => { for (let i = 0; i < 4; i++) { p.g.save(); p.g.translate(150, 170); p.g.rotate(-0.4 + 0.25 * i); p.poly([[-70, -130], [70, -130], [70, 0], [-70, 0]], "#9ac88a", 5); p.ell(0, -65, 26, 32, "#6a9a5a", 3); p.g.restore(); } };
/** the professor's magnifying glass */
const glass = (p: Pen) => { p.stroke([[150, 150], [240, 250]], 22, "#5a3a20"); p.ell(110, 110, 80, 80, "#bfe0f4", 12); p.ell(90, 90, 24, 18, "#ffffff", 0); };
/** a speech balloon with an X: no */
const noBubble = (p: Pen) => { p.ell(150, 120, 130, 100, "#ffffff", 9); p.poly([[90, 200], [60, 270], [140, 214]], "#ffffff", 9); p.stroke([[100, 70], [200, 170]], 24, "#c8323a"); p.stroke([[200, 70], [100, 170]], 24, "#c8323a"); };
/** a money sack with a dollar sign */
const moneyBag = (p: Pen) => { p.ell(150, 190, 110, 100, "#c8b07a", 8); p.poly([[110, 80], [190, 80], [210, 40], [90, 40]], "#c8b07a", 7); p.stroke([[100, 92], [200, 92]], 10, "#6a4a2a");
  p.g.fillStyle = "#2a6a2a"; p.g.font = "bold 120px serif"; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.fillText("$", 150, 200); };
/** a court summons, a rolled paper with a red seal */
const writ = (p: Pen) => { p.poly([[20, 20], [260, 20], [260, 340], [20, 340]], "#f4ecd4", 7); for (let i = 0; i < 7; i++) p.stroke([[50, 70 + i * 34], [230, 70 + i * 34]], 4, "#9a8a7a"); p.ell(200, 300, 30, 30, "#c8282a", 4); };
/** the newspaper with the headline */
const paper = (p: Pen) => { p.poly([[10, 10], [490, 10], [490, 650], [10, 650]], "#ece4d0", 8);
  p.g.fillStyle = "#1e1e22"; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.font = "bold 46px serif"; p.g.fillText("THE DAILY COURIER", 250, 60);
  p.stroke([[30, 95], [470, 95]], 4); p.g.font = "bold 110px serif"; p.g.fillText("GIANT", 250, 190); p.g.fillText("A HOAX!", 250, 300);
  p.poly([[40, 360], [230, 360], [230, 520], [40, 520]], "#bcb4a0", 4); p.ell(135, 440, 70, 26, "#8a8478", 3);
  for (let i = 0; i < 9; i++) p.stroke([[260, 370 + i * 30], [470, 370 + i * 30]], 4, "#8a8478"); for (let i = 0; i < 3; i++) p.stroke([[40, 560 + i * 30], [470, 560 + i * 30]], 4, "#8a8478"); };
/** a cartoon horse, side view facing right, 600 x 440; ph = leg phase */
const horse = (c: string, ph: number) => (p: Pen) => {
  const leg = (x: number, a: number) => p.stroke([[x, 250], [x + 30 * Math.sin(a), 330], [x + 20 * Math.sin(a), 410]], 26, mix(c, "#000000", 0.25));
  leg(170, ph * 6.28); leg(410, ph * 6.28 + 3.14);
  p.ell(290, 220, 170, 80, c, 9); leg(200, ph * 6.28 + 3.14); leg(440, ph * 6.28);
  p.poly([[410, 200], [470, 80], [520, 70], [540, 110], [470, 220]], c, 9); p.ell(530, 100, 52, 34, c, 9, 0, 360, 30);
  p.stroke([[470, 70], [430, 160], [418, 210]], 22, "#3a2a1e"); p.stroke([[122, 200], [80, 290], [96, 330]], 24, "#3a2a1e");
  p.dot(530, 88, 7); p.poly([[496, 56], [506, 30], [516, 60]], c, 6); };
/** a brass horn for the bandsmen */
const horn = (p: Pen) => { p.stroke([[20, 80], [140, 80]], 14, "#e0b040"); p.ell(170, 80, 40, 56, "#f0c850", 7); };
/** a big bass drum, 220 x 220 */
const bassDrum = (p: Pen) => { p.ell(110, 110, 96, 96, "#f4ecd8", 8); p.ell(110, 110, 70, 70, null as unknown as string, 0); p.stroke([[30, 60], [190, 160]], 10, "#c8323a"); p.stroke([[30, 160], [190, 60]], 10, "#2a3a8a"); };
/** music notes */
const note = (k: number) => (p: Pen) => { p.ell(60, 140, 34, 26, "#fff3b0", 6); p.stroke([[90, 140], [94, 30 + 10 * k]], 9, "#fff3b0"); p.stroke([[94, 30], [140, 60]], 9, "#fff3b0"); };
/** a camera-phone flash star */
const flashStar = (p: Pen) => { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 60 : 140; p.stroke([[150, 150], [150 + r * Math.cos(a), 150 + r * Math.sin(a)]], 12, "#ffffff"); } p.ell(150, 150, 40, 40, "#ffffff", 0); };
const motionL = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 14 * (i % 2), 30 + i * 46], [280 - 40 * (i % 2), 30 + i * 46]], 9, "#f4f0e4"); };

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  /** the giant on its back, head toward +x, centred on c (c[1] = the floor under it) */
  const lying = (c: V3, paint = GYP, sink = 0) => veh("giant", paint, [c[0] - 1.52, c[1] + 0.27 - sink, c[2]], -Math.PI / 2, { pitch: -Math.PI / 2 });
  /** someone walking along (dx, dz): a side card when seen from the side, a front card otherwise */
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, mode: "march" | "stroll" = "stroll", fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, fo, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else P({ i, o, key, at, fo: { mode, phase: q(((t * rate + hh(i, 3)) % 1), 24), expr }, blob: false });
    blob(out, x, y, z, 1);
  };
  /** a side-view stander facing (dx, dz) */
  const profile = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, extra: object = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { ...extra, mode: "stand", expr, blink: lidAt(t, i) }, 1));
    blob(out, x, y, z, 1);
  };
  /** a point near someone's mouth / hand, offset toward the camera and sideways on screen */
  const near = (at: V3, up: number, side: number, fwd = 0.08): V3 => {
    const dx = cam.pos.x - at[0], dz = cam.pos.z - at[2], n = Math.hypot(dx, dz) || 1;
    return [at[0] + (dx / n) * fwd + cam.right.x * side, at[1] + up, at[2] + (dz / n) * fwd + cam.right.z * side];
  };
  const cigarOn = (at: V3, side = 0.12, up = 1.37) => { // side < 0: the cigar points left
    const m = side < 0 ? -1 : 1;
    card(out, "cigar", 200, 60, cigar, near(at, up, side + 0.1 * m), 0.2, 0.06, { rot: m > 0 ? 0.15 : Math.PI - 0.15 });
    const k = (t * 0.7) % 1; card(out, `smk${Math.floor(k * 8)}`, 200, 300, smoke(k), near(at, up + 0.2 + 0.3 * k, side + 0.22 * m), 0.18, 0.27, { soft: true });
  };
  /** the queue walks along z = lane toward the gate at x 0, then turns in at the tent door (z -3.6) */
  const queue = (n: number, step: number, lane = -7.4) => {
    const turn = -3.6 - lane, L = n * 0.9;
    for (let k = 0; k < n; k++) { const d = (((k * 0.9 - step) % L) + L) % L, on = d > turn; // d = how far from the door; it shrinks as they walk
      walker(100 + k, FOLK[k % FOLK.length], `fk${k % FOLK.length}`, on ? Fm(-(d - turn) * 1.2, 0, lane) : Fm(0.12 * Math.sin(k), 0, -3.6 - d), on ? 1 : 0, on ? 0 : 1, k % 3 ? "smile" : "grin", 1.2); }
  };
  const horseAt = (key: string, c: string, at: V3, w: number, ph: number) => card(out, `${key}${Math.round(ph * 6) % 6}`, 600, 440, horse(c, Math.round(ph * 6) / 6), at, w, w * 0.73, { });

  switch (id) {
    case 1: {
      // hook: low in the pit; two diggers swing picks at the floor; clods fly at the lens
      const sw = (k: number) => { const ph = (t * 1.3 + k * 0.5) % 1; return ph < 0.6 ? ph / 0.6 : 1 - (ph - 0.6) / 0.4; };
      P({ i: 1, o: DIG(0), key: "dig0", at: Fm(-0.38, -PIT, 0.8), fo: stand(ex<Expr>(t, [0, "stern"], [T_HIT - 0.1, "shock"]), { prop: ["pick", q(sw(0), 8)], tilt: 0.06 }) });
      P({ i: 2, o: DIG(1), key: "dig1", at: Fm(0.42, -PIT, 0.84), fo: stand(ex<Expr>(t, [0, "neutral"], [T_HIT, "shock"]), { prop: ["pick", q(sw(1), 8)], tilt: -0.05 }) });
      for (let k = 0; k < 4; k++) { const a = ((t * 0.9 + k * 0.27) % 1); card(out, "clod", 120, 120, clod, Fm(-0.2 + 0.4 * k - 0.6, -0.9 + 3.2 * a - 2.2 * a * a, 0.1 - 0.5 * a), 0.1, 0.1, { rot: a * 6 }); }
      if (t > T_HIT + 0.3) card(out, "spk", 300, 300, sparks(clamp01((t - T_HIT - 0.3) / 0.3)), Fm(-0.4, -1.0, 0.3), 0.6, 0.6);
      break;
    }
    case 2: {
      // macro: the pick bites into the floor and rings on stone toes; sparks
      lying(Fm(0, -PIT, 0), GYP, 0.22);
      const a = clamp01((t - T_HIT - 0.1) / 0.3);
      P({ i: 1, o: DIG(0), key: "dig0", at: Fm(-2.1, -PIT, 0.9), fo: stand(ex<Expr>(t, [0, "stern"], [T_HIT + 0.45, "shock"]), { prop: ["pick", q(1 - a, 8)] }) });
      if (t > T_HIT + 0.42 && t < T_HIT + 0.9) { const k = clamp01((t - T_HIT - 0.42) / 0.45); card(out, `spk${Math.round(k * 6)}`, 300, 300, sparks(k), Fm(-1.42, -0.8, 0.05), 0.5, 0.5); }
      for (let k = 0; k < 3; k++) { const b = t - T_HIT - 0.45 - 0.05 * k; if (b > 0 && b < 0.8) card(out, `ds${k}`, 300, 300, (p) => fxPuff(p, b / 0.8), Fm(-1.45 + 0.15 * k, -0.95 + 0.4 * b, 0.1), 0.3 + 0.4 * b, 0.3 + 0.4 * b, { soft: true }); }
      break;
    }
    case 3: {
      // crane up: the whole stone man lies in the pit; the diggers jump back out on the rim
      lying(Fm(0, -PIT, 0));
      P({ i: 1, o: DIG(0), key: "dig0", at: Fm(-0.95, 0, 1.45), fo: stand(ex<Expr>(t, [0, "shock"], [T_MAN, "dazed"]), { tilt: -0.1, prop: "point" }) });
      P({ i: 2, o: DIG(1), key: "dig1", at: Fm(1.15, 0, 1.45), fo: stand("shock", { tilt: 0.12 }) });
      if (t > T_TEN - 0.1 && t < T_TEN + 0.35) card(out, "ml", 300, 200, motionL, Fm(0, 0.4, 0), 1.4, 0.8, { rot: Math.PI / 2 });
      break;
    }
    case 4: {
      // low close: the preacher raises his Bible; a giant from the Book floats up in his thought; a farm wife gasps
      lying(Fm(0, -PIT, 0));
      const at: V3 = Fm(-2.6, 0, -2.1);
      P({ i: 3, o: PREACH, key: "pr", at, fo: stand(ex<Expr>(t, [0, "neutral"], [T_PETR, "shock"], [T_BIBLE, "proud"]), { gr: [0.3, 1.5], headTilt: -0.06 }) });
      card(out, "bible", 200, 260, bible, near(at, 1.66, 0.3, 0.3), 0.3, 0.39, { rot: -0.1 });
      P({ i: 4, o: FOLK[0], key: "fk0", at: Fm(-1.5, 0, -1.25), fo: stand(ex<Expr>(t, [0, "neutral"], [T_GIANT, "shock"]), { prop: "basket" }) });
      P({ i: 5, o: FOLK[5], key: "fk5", at: Fm(1.6, 0, 1.6), fo: stand("shock", { prop: "point" }) });
      if (t > T_GIANT - 0.2) { const k = pop(t, T_GIANT - 0.2); card(out, "tbub", 500, 400, thought(bibleGiant), Fm(-2.2, 2.75, -1.75), 1.0 * k, 0.8 * k); }
      break;
    }
    case 5: {
      // wide crane: the tent over the pit; buggies on the lane; a queue snakes to the door
      queue(24, t * 0.9);
      P({ i: 6, o: NEWELL, key: "new", at: Fm(-1.05, 0, -3.1), fo: stand("grin", { prop: "point" }) });
      veh("buggy", "#1e1e26", Fm(7.0, 0, -7.6), -Math.PI / 2); horseAt("hb", "#8a5a3a", Fm(9.6, 1.0, -7.6), 2.0, 0);
      veh("buggy", "#2a2a3a", Fm(-12 + 2.8 * (t - 11.5), 0, -8.6), Math.PI / 2); horseAt("hm", "#5a3a2a", Fm(-9.4 + 2.8 * (t - 11.5), 1.0, -8.6), -2.0, (t * 1.6) % 1);
      veh("wagon", "#7a5a3a", Fm(11, 0, -3.5), 0.3);
      break;
    }
    case 6: {
      // macro: a coin rings into Newell's tin under the sign
      P({ i: 6, o: NEWELL, key: "new", at: Fm(-1.0, 0, -3.05), fo: stand(ex<Expr>(t, [0, "grin"], [T_FIFTY, "laugh"]), { prop: "point" }) });
      for (const t0 of [T_CHARGED - 0.1, T_FIFTY + 0.25, T_LOOK - 0.05]) { const a = t - t0; if (a > 0 && a < 0.45) card(out, "coin", 120, 120, coin, Fm(-1.15 - 0.75 * (1 - a / 0.45), 1.3 + 0.9 * a - 3.1 * a * a, -3.65), 0.07, 0.07, { rot: a * 9 });
        if (a > 0.45 && a < 0.8) card(out, `cs${Math.round((a - 0.45) * 10)}`, 300, 300, (p) => fxStars(p, (a - 0.45) / 0.35), Fm(-1.15, 1.02, -3.66), 0.18, 0.18); }
      break;
    }
    case 7: {
      // inside the tent at low light: push on the giant's stone face; two silhouettes lean over the rim
      lying(Fm(0, -PIT, 0));
      P({ i: 8, o: FOLK[2], key: "fk2", at: Fm(0.4, 0, 1.7), blob: false, fo: stand("shock", { tilt: 0.12 }) });
      P({ i: 9, o: FOLK[3], key: "fk3", at: Fm(2.6, 0, 1.6), blob: false, fo: stand("nervous", { tilt: -0.1 }) });
      card(out, "lant", 160, 240, lantern, Fm(-0.2, 1.9, 0.6), 0.24, 0.36);
      break;
    }
    case 8: {
      // the Chicago shed: the carvers chip a man out of the gypsum block; Hull points with his cigar
      lying(Sh(0, 0.8, 0), GYP2);
      veh("block", "#ddd6c8", Sh(-1.15, 1.13, 0), 0, { s: 1.3 });
      const hit = (k: number) => { const ph = (t * 2.2 + k * 0.4) % 1; return ph < 0.7 ? ph / 0.7 : 1 - (ph - 0.7) / 0.3; };
      P({ i: 10, o: DIG(1), key: "dig1", at: Sh(0.4, 0, 1.25), blob: false, fo: stand("stern", { prop: ["hammer", q(hit(0), 8)] }) });
      P({ i: 11, o: DIG(0), key: "dig0", at: Sh(-2.55, 0, 0.6), blob: false, fo: stand("neutral", { prop: ["hammer", q(hit(1), 8)] }) });
      for (let k = 0; k < 2; k++) { const ph = (t * 2.2 + k * 0.4) % 1; if (ph > 0.95 || ph < 0.25) { const a = ((ph + 0.05) % 1) / 0.3; for (let j = 0; j < 3; j++) card(out, "chip", 80, 80, chip, Sh((k ? -1.9 : 0.1) + 0.2 * j * a, 1.2 + 0.5 * a - 0.6 * a * a, (k ? 0.3 : 0.4) - 0.2 * a), 0.06, 0.06, { rot: a * 5 + j }); } }
      const hat: V3 = Sh(0.4, 0, -1.6);
      P({ i: 12, o: HULL, key: "hull", at: hat, blob: false, fo: stand(ex<Expr>(t, [0, "smile_closed"], [T_HULL, "grin"], [T_GYPSUM, "proud"]), { prop: "point", tilt: -0.06 }) });
      cigarOn(hat);
      break;
    }
    case 9: {
      // night: Hull and Newell lower the giant off the wagon on ropes from the tripod
      veh("tripod", "#7a5a3a", Fm(0, 0, 0)); veh("wagon", "#6a4a2a", Fm(-4.6, 0, 2.0), Math.PI / 2 - 0.2);
      const y = lowerY(t);
      veh("giant", GYP, [Fm(0, 0, 0)[0] - 1.52, Fm(0, y, 0)[1], Fm(0, 0, 0)[2]], -Math.PI / 2, { pitch: -Math.PI / 2, roll: 0.04 * Math.sin(t * 2) });
      for (const x of [-0.7, 0.9]) { const top = 4.1, bot = y + 0.45; card(out, "rope", 40, 400, rope, Fm(x * 0.2, (top + bot) / 2, 0), 0.04, top - bot, { yaw: 0 }); }
      P({ i: 12, o: HULL, key: "hull", at: Fm(-2.15, 0, -1.6), fo: stand(ex<Expr>(t, [0, "pained"], [T_EARLIER, "grin"]), { gl: [-0.02, 1.32], gr: [0.1, 1.02], tilt: 4 }) });
      P({ i: 6, o: NEWELL, key: "new", at: Fm(2.3, 0, -1.5), fo: stand(ex<Expr>(t, [0, "nervous"], [T_COUSIN, "grin"]), { gl: [-0.1, 1.02], gr: [0.02, 1.32], tilt: -4 }) });
      for (const [hx, hz, sg] of [[-2.15, -1.6, 1], [2.3, -1.5, -1]] as const) { const x1 = hx, dx = Math.abs(x1), dy = 4.1 - 1.0; card(out, "ropeS", 60, 600, (p) => { p.poly([[14, 0], [46, 0], [46, 600], [14, 600]], "#c9a068", 12); for (let i = 0; i < 12; i++) p.stroke([[18, 20 + i * 50], [42, 40 + i * 50]], 6, "#8a6a3a"); }, Fm(x1 / 2, (4.1 + 1.0) / 2, hz - 0.2), 0.09, Math.hypot(dx, dy), { rot: sg * Math.atan2(dx, dy) }); }
      card(out, "lant", 160, 240, lantern, Fm(1.4, 1.5, -1.9), 0.24, 0.36);
      card(out, "lant", 160, 240, lantern, Fm(-3.6, 1.6, 1.0), 0.24, 0.36);
      break;
    }
    case 10: {
      // macro: the ledger on the barrel by lantern light: the total goes in, circled
      card(out, `led${Math.round(clamp01((t - T_TWO + 0.2) / 1.5) * 6)}`, 600, 420, ledger(clamp01((t - T_TWO + 0.2) / 1.5)), Fm(3.08, 0.915, -2.78), 0.5, 0.35, { flat: true, rot: Math.PI + 0.1 });
      card(out, "lant", 160, 240, lantern, Fm(3.45, 1.12, -2.55), 0.16, 0.24);
      const at: V3 = Fm(3.35, 0, -1.95);
      P({ i: 12, o: HULL, key: "hull", at, fo: stand(ex<Expr>(t, [0, "neutral"], [T_DOLLARS - 0.2, "nervous"]), { prop: "paper" }) });
      card(out, "bills", 300, 260, bills, near(at, 1.05, 0.25, 0.2), 0.3, 0.26);
      break;
    }
    case 11: {
      // over the professor's shoulder: he waves his report and scowls at the giant; the crowd streams right past him
      // (they walk inside the fence, well behind him: nobody passes the lens)
      queue(16, t * 1.0, -4.45);
      const at: V3 = Fm(-2.3, 0, -6.5);
      profile(13, PROF, "prof", at, 1, 0.15, ex<Expr>(t, [0, "stern"], [T_AFAKE, "laugh"], [T_CROWDS, "shock"]), { gl: [-0.42, 1.0] });
      card(out, "glass", 300, 300, glass, near(at, 1.16, -0.44, 0.2), 0.34, 0.34, { rot: 0.3 });
      P({ i: 6, o: NEWELL, key: "new", at: Fm(-1.05, 0, -3.1), fo: stand(ex<Expr>(t, [0, "grin"], [T_COMING, "laugh"]), { prop: "point" }) });
      break;
    }
    case 12: {
      // low hero: Barnum strides up the lane holding out a bag of money
      queue(16, t * 0.9, -4.1);
      const x = -1.9 + 0.4 * clamp01((t - 31) / 2.0);
      const at: V3 = Fm(x, 0, -5.4);
      P({ i: 14, o: BARNUM, key: "bar", at, fo: stand(ex<Expr>(t, [0, "grin"], [T_FIFTYK, "proud"]), t > T_OFFERED ? { gr: [0.5, 1.24], tilt: -1 } : {}) });
      { const k = pop(t, T_OFFERED); if (k > 0) card(out, "mbag", 300, 300, moneyBag, near(at, 1.05, 0.5, 0.28), 0.46 * k, 0.42 * k); }
      P({ i: 15, o: OWNER, key: "own", at: Fm(-0.6, 0, -4.9), fo: stand(ex<Expr>(t, [0, "neutral"], [T_FIFTYK, "shock"])) });
      break;
    }
    case 13: {
      // close: the owner shakes his head: no
      const at: V3 = Fm(0.6, 0, -4.6);
      P({ i: 15, o: OWNER, key: "own", at, fo: stand(ex<Expr>(t, [0, "stern"], [T_NO, "proud"]), { headTilt: t > T_NO - 0.3 && t < T_NO + 0.6 ? 0.12 * Math.sin((t - T_NO) * 22) : 0 }) });
      if (t > T_NO - 0.1) { const k = pop(t, T_NO - 0.1); card(out, "nob", 300, 300, noBubble, near(at, 2.06, -0.34, 0.1), 0.3 * k, 0.3 * k); }
      break;
    }
    case 14: {
      // the museum hall: Barnum whips the red cloth off his own giant, then points at the banner
      lying(Mu(0, 1.18, 3.0), GYP2);
      const a = clamp01((t - T_COPY + 0.3) / 0.6);
      if (a < 1) veh("drape", "#7a1e2a", Mu(-2.2 * a, 1.18 + 2.5 * a, 3.0 + 0.5 * a), 0, { roll: 1.2 * a, s: 1 - 0.3 * a });
      P({ i: 14, o: BARNUM, key: "bar", at: Mu(-1.95, 0.6, 2.3), blob: false, fo: stand(ex<Expr>(t, [0, "grin"], [T_COPY, "proud"], [T_THEIRS, "laugh"]), { prop: t < T_COPY ? "hug" : "point", tilt: -0.06 }) });
      for (let k = 0; k < 4; k++) P({ i: 20 + k, o: FOLK[k], key: `fk${k}`, at: Mu(-1.75 + 0.78 * k, 0, 0.75 + 0.3 * (k % 2)), scale: 0.86, fo: stand(ex<Expr>(t, [0, "neutral"], [T_COPY + 0.1 * k, "shock"], [T_FAKE2, "laugh"])) });
      if (t > T_COPY - 0.1 && t < T_COPY + 0.7) card(out, "bst", 300, 300, (p) => fxStars(p, (t - T_COPY + 0.1) / 0.8), Mu(0, 1.9, 2.6), 1.2, 1.2);
      break;
    }
    case 15: {
      // high crane over Broadway at sunset: a huge crowd jams the museum steps and spills over the street
      for (let k = 0; k < 70; k++) { const r = Math.sqrt(k) * 1.05, a = k * 2.4, x = r * Math.cos(a) * 1.8, z = 5.4 - Math.abs(r * Math.sin(a)) * 0.9;
        P({ i: 30 + k, o: FOLK[k % FOLK.length], key: `fk${k % FOLK.length}`, at: St(x, z > 5.5 ? 0.15 : 0, z), fo: stand(k % 3 ? "grin" : "smile", { prop: k % 5 === 0 ? "point" : k % 7 === 0 ? "paperUp" : null, tilt: 0.05 * Math.sin(t * 3 + k) }) }); }
      for (let k = 0; k < 8; k++) walker(110 + k, FOLK[(k + 3) % FOLK.length], `fk${(k + 3) % FOLK.length}`, St(-30 + ((t * 2.2 + k * 4) % 30), 0, -2 - (k % 3)), 1, 0, "grin", 1.5);
      veh("buggy", "#1e1e26", St(-14 + 3 * (t - 39.3), 0, -6.5), Math.PI / 2); horseAt("hm", "#5a3a2a", St(-11.4 + 3 * (t - 39.3), 1.0, -6.5), -2.0, (t * 1.6) % 1);
      break;
    }
    case 16: {
      // the courtroom from the back: the owners wave their writ; Barnum leans back, unbothered; the judge looks down
      P({ i: 16, o: JUDGE, key: "jdg", at: Ct(0, 0.95, 5.0), blob: false, fo: stand(ex<Expr>(t, [0, "stern"], [T_JUDGE, "neutral"]), { prop: "gavelDown" }) });
      const ow: V3 = Ct(-0.9, 0, 1.4);
      P({ i: 15, o: OWNER, key: "own", at: ow, fo: stand(ex<Expr>(t, [0, "stern"], [T_SUED, "shock"]), t > T_SUED - 0.2 ? { gl: [-0.34, 1.62] } : {}) });
      { const k = pop(t, T_SUED - 0.2); if (k > 0) card(out, "writ", 280, 360, writ, near(ow, 1.88, -0.36, 0.3), 0.3 * k, 0.39 * k, { rot: -0.15 }); }
      P({ i: 14, o: BARNUM, key: "bar", at: Ct(-0.1, 0, 0.3), fo: stand("whistle", { tilt: 0.08 }) });
      break;
    }
    case 17: {
      // low close: the judge brings the gavel down: "fine"
      const up = t < T_FINE - 0.15 || t > T_FINE + 0.6;
      P({ i: 16, o: JUDGE, key: "jdg", at: Ct(0, 0.95, 5.0), blob: false, fo: stand(ex<Expr>(t, [0, "stern"], [T_FINE, "grin"], [T_COURT, "laugh"]), { prop: up ? "gavelUp" : "gavelDown", headTilt: 0.05 }) });
      if (t > T_FINE && t < T_FINE + 0.5) card(out, `gb${Math.round((t - T_FINE) * 12)}`, 300, 300, sparks(clamp01((t - T_FINE) / 0.5)), Ct(0.5, 2.1, 4.1), 0.5, 0.5);
      break;
    }
    case 18: {
      // the punchline image: the stone giant stands in the witness box, a Bible under its hand
      veh("giant", GYP, Ct(2.7, 0.05, 2.5), Math.PI);
      card(out, "bible", 200, 260, bible, Ct(2.62, 1.3, 1.42), 0.32, 0.4, { yaw: 0, rot: 0.05 });
      P({ i: 16, o: JUDGE, key: "jdg", at: Ct(0, 0.95, 5.0), blob: false, fo: stand(ex<Expr>(t, [0, "grin"], [T_REAL, "laugh"]), { prop: "point" }) });
      break;
    }
    case 19: {
      // night on Broadway: Hull under a gas lamp, cigar glowing; the queue still winds into the museum
      for (let k = 0; k < 16; k++) { const x = -10 + ((k * 1.2 + t * 0.5) % 19), z = x > 6 ? 7.0 : 6.4; walker(120 + k, FOLK[k % FOLK.length], `fk${k % FOLK.length}`, St(x * 0.9 - 1, 0.15, z), 1, 0, k % 2 ? "grin" : "smile", 1.0); }
      const at: V3 = St(-1.4, 0, 1.5);
      P({ i: 12, o: HULL, key: "hull", at, fo: stand(ex<Expr>(t, [0, "neutral"], [T_FOOL, "smile_closed"], [T_WELL, "grin"]), { headTilt: -0.05 }) });
      cigarOn(at);
      break;
    }
    case 20: {
      // the bandwagon: a red and gold band wagon rolls down Broadway, and everyone climbs aboard
      const x = wagonX(t);
      veh("bandwagon", "#b8282e", St(x, 0, 2.6), -Math.PI / 2);
      horseAt("hw1", "#e8e2d8", St(x - 4.4, 1.15, 2.2), -2.4, (t * 1.8) % 1); horseAt("hw2", "#d8d0c4", St(x - 4.0, 1.15, 3.0), -2.4, (t * 1.8 + 0.5) % 1);
      for (let k = 0; k < 3; k++) { const at: V3 = St(x - 0.9 + 1.0 * k, 2.18, 2.6); P({ i: 60 + k, o: FOLK[(k + 1) % 6], key: `fk${(k + 1) % 6}`, at, blob: false, fo: stand("laugh", { mode: "dance", phase: q((t * 1.8 + k * 0.3) % 1, 12) } as Partial<FrontOpts>) });
        if (k === 1) card(out, "drum", 220, 220, bassDrum, near(at, 0.72, 0, 0.3), 0.6, 0.6); else card(out, "horn", 220, 160, horn, near(at, 1.65, k ? -0.25 : 0.25, 0.3), 0.36, 0.26, { rot: k ? 0.3 : -0.3 }); }
      const n = 4 + Math.floor(clamp01((t - T_BAND) / 3.5) * 10);
      for (let k = 0; k < n; k++) { const on = k < n - 4, ax = x - 2.0 + 0.6 * (k % 7) + (on ? 0 : 0.3), az = on ? 2.0 + 0.9 * Math.floor(k / 7) + 0.3 : 0.2 - 0.3 * (k % 3);
        P({ i: 70 + k, o: FOLK[k % FOLK.length], key: `fk${k % FOLK.length}`, at: St(ax, on ? 2.18 : 0, on ? 1.6 + 0.4 * (k % 3) : az), blob: !on, fo: stand(on ? "laugh" : "grin", { prop: on ? null : "point", tilt: 0.06 * Math.sin(t * 5 + k) }) }); }
      for (let k = 0; k < 3; k++) { const a = (t * 0.8 + k / 3) % 1; card(out, `nt${k}`, 160, 200, note(k), St(x - 0.5 + k * 0.6, 3.2 + 1.6 * a, 2.4), 0.3, 0.38, { rot: 0.3 * Math.sin(t * 4 + k) }); }
      break;
    }
    case 21: {
      // close: Hull, the newspaper open: GIANT A HOAX! He just shrugs and lights another cigar
      const at: V3 = St(2.9, 0, 1.3);
      P({ i: 12, o: HULL, key: "hull", at, fo: stand(ex<Expr>(t, [0, "neutral"], [T_CONF, "smile_closed"], [T_CONF + 0.8, "grin"]), { gl: [0.18, 1.2], gr: [0.68, 1.34], headTilt: 0.06 }) });
      card(out, "news", 500, 660, paper, near(at, 1.48, 0.42, 0.3), 0.5, 0.66, { rot: 0.08 });
      cigarOn(at, -0.12, 1.3);
      break;
    }
    case 22: {
      // today: tourists hold up phones at the giant in its museum pit; flashes pop
      lying(Md(0, -PIT, 0));
      // they stand behind the far rail, so the giant lies in front of them in full view
      for (let k = 0; k < 4; k++) { const at: V3 = Md(-1.2 + 0.98 * k, 0, 2.15 + 0.12 * (k % 2)); P({ i: 80 + k, o: MOD[k], key: `md${k}`, at, fo: stand(ex<Expr>(t, [0, k % 2 ? "shock" : "smile"], [T_PAY + 0.2 * k, "grin"]), { prop: "phoneUp" }) });
        for (const ft of [T_MUSEUMS + 0.35 * k, T_THEM + 0.15 + 0.17 * k]) if (t > ft && t < ft + 0.2) card(out, "fl", 300, 300, flashStar, near(at, 1.75, 0.3, 0.3), 0.35, 0.35); }
      if (t > T_THEM + 0.45 && t < T_THEM + 0.65) card(out, "flz", 300, 300, flashStar, Md(2.0, 0.25, 0.75), 0.5, 0.5);
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void lerp; void smooth; void wagonX; void TT; void ST; void Ct; void Sh; void Md;
  return out;
};
export { FPS };
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
