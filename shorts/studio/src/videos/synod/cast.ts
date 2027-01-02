// "The Cadaver Synod" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, h, HALL, NORTH, CELL, TOMB, GRAVE, fallY, T_LOST, T_DEAD, T_HATED, T_DUG, T_ROBES, T_SHOUT, T_PERJ, T_BREAK, T_TALK, T_DEACON, T_ANSW, T_HELP, T_GUILTY, T_WIPED, T_CUT, T_THROWN, T_HORR, T_ROSE, T_PRISON, T_STRANG, T_DAMN, T_ERASE, T_CLEARED, T_BANNED, T_SAYING } from "./story";
import { NOINK } from "./ink";
import { BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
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



export type Stage = { places: Place[]; fx: FxPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
/** Formosus, nine months dead: grey-green skin, eyes shut, white papal robes and mitre */
const CORPSE: Outfit = { cut: "plain", jacket: "#f4f0e6", dress: "#f4f0e6", pants: "#f4f0e6", boots: "#c8a040", hat: "mitre", skin: "#b4c098", sash: "#c8a040" };
/** Stephen VI, our lead: white robes with a red stole, mitre, stout */
const STEPHEN: Outfit = { cut: "plain", jacket: "#f8f4ea", dress: "#f8f4ea", pants: "#f8f4ea", boots: "#a8202a", hat: "mitre", skin: SK[1], moustache: "#5a3a2a", sash: "#c0303a", build: "stout" };
const CARDINAL = (v: number): Outfit => ({ cut: "plain", jacket: "#b0202a", dress: "#b0202a", pants: "#b0202a", boots: "#2a1a1a", hat: "cap", cap: "#b0202a", skin: SK[v % 4], moustache: v % 2 ? "#4a3020" : undefined, look: { cut: "smock", hk: "crop", apron: undefined, rosy: false, mod: true, hat: "beret", hc: "#c8202a", hb: "#8a1420", c: "#d8303a" } } as Outfit);
const DEACON: Outfit = { cut: "plain", jacket: "#2a2a34", dress: "#2a2a34", pants: "#2a2a34", boots: "#1a1a1a", hat: "hair", hair: "#3a2a1a", skin: SK[2], look: { cut: "smock", hk: "crop", apron: undefined, rosy: false, mod: true } } as Outfit;
const DIGGER = (v: number): Outfit => ({ jacket: ["#6a4a2a", "#5a5a3a"][v % 2], pants: "#3a3028", boots: "#2a2020", hat: "cap", cap: "#4a3a2a", skin: SK[(v + 1) % 4], belt: "#3a2a1a", look: { cut: "smock", hk: "crop", apron: undefined, rosy: false, mod: true, hat: "round" } } as Outfit);
const CITIZEN = (v: number): Outfit => v % 3 === 1 ? { jacket: ["#a85a3a", "#4a6a8a", "#6a8a4a", "#8a6a9a"][v % 4], dress: ["#c8783a", "#5a7a9a", "#7a5a3a"][v % 3], pants: "#3a3a3a", boots: "#3a2a20", hat: "bonnet", skin: SK[v % 4] }
  : { look: { cut: "smock", mod: true, capk: "flat" }, jacket: ["#a85a3a", "#4a6a8a", "#6a8a4a", "#8a6a3a", "#7a3a3a"][v % 5], pants: ["#3a3a3a", "#4a3a2a"][v % 2], boots: "#3a2a20", hat: v % 2 ? "cap" : "hair", cap: "#5a4a3a", hair: ["#3a2a1a", "#6a4a2a"][v % 2], skin: SK[v % 4], moustache: v % 4 === 0 ? "#3a2a1a" : undefined } as Outfit;
const GUARD: Outfit = { cut: "tunic", jacket: "#5a4a3a", pants: "#3a3028", boots: "#2a2020", hat: "helm", skin: SK[3], belt: "#8a6a3a", look: { cut: "smock", hk: "crop", apron: undefined, rosy: false, mod: true } } as Outfit;
const MONK: Outfit = { cut: "plain", jacket: "#5a4a3a", dress: "#5a4a3a", pants: "#5a4a3a", boots: "#3a2a20", hat: "hair", hair: "#2a1a10", skin: SK[0], look: { cut: "smock", hk: "crop", apron: undefined, rosy: false, mod: true } } as Outfit;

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
const sit = (expr: Expr, tilt = 0): FrontOpts => ({ mode: "sit", expr, tilt });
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
const wordBurst = (text: string, fill: string, px = 120) => (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 190 : 140 + 20 * Math.sin(i * 2.7); pts.push([250 + r * 1.2 * Math.cos(a), 200 + r * 0.95 * Math.sin(a)]); }
  p.poly(pts, fill, 12); label(p, text, 250, 205, px, INKC, "sans-serif", 330);
};
const sign = (t1: string, t2: string, fill = "#f4ead0") => (p: Pen) => { p.poly([[20, 30], [780, 30], [780, 300], [20, 300]], fill, 12); label(p, t1, 400, t2 ? 115 : 165, 84, INKC, "sans-serif", 700); if (t2) label(p, t2, 400, 225, 62, "#5a3a20", "sans-serif", 700); };
/** a wall calendar page, 300 x 360 */
const calendar = (n: number) => (p: Pen) => {
  p.poly([[20, 40], [280, 40], [280, 340], [20, 340]], "#f4f0e4", 10); p.poly([[20, 40], [280, 40], [280, 110], [20, 110]], "#c8323a", 0); p.stroke([[20, 110], [280, 110]], 8);
  label(p, "YEAR", 150, 76, 48, "#f4f0e4"); label(p, `${n}`, 150, 230, 170);
  for (const x of [80, 220]) p.ell(x, 40, 12, 22, "#b8c0c8", 6);
};
/** a rubber-stamp mark, 900 x 300 */
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
const bubble = (text: string, px = 54) => (p: Pen) => {
  p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10);
  label(p, text, 250, 160, px, INKC, "sans-serif", 380);
};
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 96, "#3a2410", "sans-serif", 820); label(p, text2, 500, 285, 96, "#3a2410", "sans-serif", 820);
};
const question = (p: Pen) => { p.ell(150, 150, 120, 120, "#ffe27a", 10); label(p, "?", 150, 160, 190); };
const stars = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const a = k * 0.7 + i * 2.1, x = 150 + 90 * Math.cos(a), y = 100 + 30 * Math.sin(a); p.poly([[x, y - 26], [x + 8, y - 8], [x + 26, y], [x + 8, y + 8], [x, y + 26], [x - 8, y + 8], [x - 26, y], [x - 8, y - 8]], "#ffe27a", 5); } };
const puff = (k: number) => (p: Pen) => { for (let i = 0; i < 4; i++) p.ell(50 + i * 34, 80 - 20 * ((i + k) % 2), 36 + 6 * ((i + k) % 3), 30, "#e8e4dc", 6); };
const arrowDown = (p: Pen) => p.poly([[70, 20], [130, 20], [130, 120], [180, 120], [100, 200], [20, 120], [70, 120]], "#ffe27a", 10);

const smoke = (k: number) => (p: Pen) => { for (let i = 0; i < 6; i++) p.ell(150 + 30 * Math.sin(k + i * 1.3), 450 - i * 75, 60 + i * 10, 45 + i * 8, i < 2 ? "#5a5a5a" : "#7a7a7a", 0); };
const fire = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) { const x = 60 + i * 45, hh = 120 + 60 * Math.abs(Math.sin(k * 2 + i)); p.poly([[x - 30, 280], [x, 280 - hh], [x + 30, 280]], i % 2 ? "#f4a83a" : "#e8502a", 0); } };
// ---- props drawn as cards (text only where it lives on a real object) ----
const PALE = "#b4c098";
/** the dead pope's right hand on the throne arm, 400 x 400: the three blessing fingers raised, or curled after the cut */
const hand = (curled: boolean) => (p: Pen) => {
  p.poly([[110, 380], [290, 380], [300, 250], [100, 250]], "#f4f0e6", 8); // sleeve
  p.ell(200, 220, 95, 75, PALE, 8);
  if (!curled) { for (let i = 0; i < 3; i++) { const x = 140 + i * 55; p.poly([[x - 22, 200], [x + 22, 200], [x + 20, 50 - (i === 1 ? 20 : 0)], [x - 20, 50 - (i === 1 ? 20 : 0)]], PALE, 7); p.ell(x, 50 - (i === 1 ? 20 : 0), 20, 16, PALE, 7); } p.ell(285, 210, 40, 22, PALE, 7); }
  else { for (let i = 0; i < 3; i++) p.ell(140 + i * 55, 165, 26, 22, "#d8d0c4", 7); p.ell(285, 210, 40, 22, PALE, 7); }
};
/** a bright blade glint slashing across, 700 x 240 */
const slash = (p: Pen) => { p.poly([[20, 200], [680, 30], [690, 50], [40, 225]], "#ffffff", 0); p.poly([[60, 196], [640, 46], [645, 54], [70, 204]], "#bfe0ff", 0); };
/** the verdict parchment Stephen holds up, 1000 x 420 */
const decree = (p: Pen) => { p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12); p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10); label(p, "GUILTY", 500, 200, 190, "#a8202a", "serif", 820); };
/** a loose page of his acts, 220 x 280 */
const page = (p: Pen) => { p.poly([[10, 10], [210, 10], [210, 270], [10, 270]], "#f2e6c4", 6); for (let i = 0; i < 6; i++) p.stroke([[30, 50 + i * 36], [i % 2 ? 190 : 160, 50 + i * 36]], 5, "#8a7a5a"); p.ell(170, 235, 18, 18, "#a8282e", 3); };
/** a burning torch, 160 x 420; k flicker */
const torch = (k: number) => (p: Pen) => { p.poly([[70, 410], [90, 410], [92, 170], [68, 170]], "#5a3a22", 5); p.poly([[50, 170], [110, 170], [100, 140], [60, 140]], "#3a2a22", 5); for (let i = 0; i < 3; i++) { const hh = 90 + 30 * Math.abs(Math.sin(k * 1.9 + i)); p.poly([[50 + i * 18, 145], [80 + 10 * Math.sin(k + i), 145 - hh], [90 + i * 10, 145]], i === 1 ? "#ffe27a" : "#f08a2a", 0); } };
/** the splash when the body hits the river, 700 x 600; k grows 0..3 */
const splash = (k: number) => (p: Pen) => {
  const s2 = 0.6 + 0.2 * k;
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + 0.8 * (i / 8)), r = (220 + 60 * (i % 2)) * s2; p.poly([[350 + 40 * Math.cos(a), 560], [350 + r * Math.cos(a) - 18, 560 - r * Math.sin(a)], [350 + r * Math.cos(a) + 18, 560 - r * Math.sin(a) + 10]], i % 2 ? "#dff0ff" : "#a8d0f4", 6); }
  p.ell(350, 560, 260 * s2, 50, "#dff0ff", 8); for (let i = 0; i < 6; i++) p.ell(350 + (i - 2.5) * 90 * s2, 560 - 330 * s2 - (i % 2) * 40, 18, 18, "#dff0ff", 5);
};
/** prison bars seen from outside the cell, 900 x 1000 (open between the bars) */
const bars = (p: Pen) => { p.poly([[0, 30], [900, 30], [900, 80], [0, 80]], "#2a2a30", 8); p.poly([[0, 900], [900, 900], [900, 950], [0, 950]], "#2a2a30", 8); for (let i = 0; i < 6; i++) { const x = 40 + i * 164; p.poly([[x, 30], [x + 34, 30], [x + 34, 950], [x, 950]], "#3a3a42", 6); } };
/** the portrait of Formosus on an easel with a brass plaque, 600 x 820; white = how much has been painted over */
const portrait2 = (white: number) => (p: Pen) => {
  p.poly([[100, 800], [160, 470], [180, 470], [130, 800]], "#6a4a2a", 0); p.poly([[500, 800], [440, 470], [420, 470], [470, 800]], "#6a4a2a", 0);
  p.poly([[40, 40], [560, 40], [560, 520], [40, 520]], "#c8a040", 12); p.poly([[70, 70], [530, 70], [530, 490], [70, 490]], "#3a5a8a", 6);
  p.poly([[230, 330], [370, 330], [420, 490], [180, 490]], "#f4f0e6", 6); p.ell(300, 270, 80, 80, "#fff1dd", 6);
  p.poly([[240, 200], [250, 120], [300, 80], [350, 120], [360, 200]], "#f6f2e6", 6); p.stroke([[300, 82], [300, 198]], 10, "#e0b030");
  p.ell(270, 265, 8, 10, "#241726", 0); p.ell(330, 265, 8, 10, "#241726", 0); p.stroke([[280, 305], [300, 312], [320, 305]], 5);
  if (white > 0) { const y = 70 + 420 * (1 - white); p.poly([[70, y], [530, y], [530, 490], [70, 490]], "#f2efe8", 0); for (let i = 0; i < 4; i++) p.stroke([[80, y + 10 + i * 30], [520, y + 18 + i * 30]], 4, "#e2ded4"); }
  p.poly([[220, 530], [380, 530], [380, 580], [220, 580]], "#c8a040", 5); label(p, "FORMOSUS", 300, 556, 32, "#3a2410", "serif", 150);
};
/** a plain wooden coffin carried on shoulders, 760 x 240 */
const coffin = (p: Pen) => { p.poly([[20, 90], [140, 30], [740, 50], [740, 190], [140, 210], [20, 150]], "#7a5030", 10); p.stroke([[140, 32], [140, 208]], 6); p.poly([[400, 70], [420, 70], [420, 170], [400, 170]], "#e8c050", 3); p.poly([[360, 110], [460, 110], [460, 130], [360, 130]], "#e8c050", 3); };
/** the notice nailed on the great door, 700 x 520 */
const notice = (p: Pen) => {
  p.poly([[20, 20], [680, 30], [670, 500], [30, 490]], "#f4ead0", 10);
  label(p, "BY ORDER OF THE POPE:", 350, 110, 46, "#5a3a20", "serif", 600);
  label(p, "NO CORPSES", 350, 240, 104, "#a8202a", "serif", 620); label(p, "ON TRIAL", 350, 360, 104, "#a8202a", "serif", 620);
  for (const [x, y] of [[50, 50], [650, 58], [60, 462], [640, 470]] as const) p.ell(x, y, 12, 12, "#5a5a5a", 3);
};
const bird = (k: number) => (p: Pen) => { p.ell(100, 110, 50, 34, "#3a3a46", 6); p.ell(150, 85, 26, 24, "#3a3a46", 6); p.poly([[172, 82], [198, 90], [172, 96]], "#e8a03a", 3); p.ell(156, 80, 5, 5, "#ffffff", 0); p.poly([[70, 100], [20, 60 + (k % 2) * 50], [100, 112]], "#2a2a36", 5); };
const moths = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const x = 60 + i * 80 + 16 * Math.sin(k * 1.3 + i * 2), y = 80 + 30 * Math.sin(k * 1.9 + i); p.ell(x - 8, y, 10, 6, "#d8d0b8", 2); p.ell(x + 8, y, 10, 6, "#d8d0b8", 2); } };
const clods = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) p.ell(40 + i * 30 + 6 * k, 120 - ((i * 37 + k * 23) % 90), 12 + (i % 3) * 4, 10, i % 2 ? "#6a4a32" : "#4a3222", 4); };

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Hl = (x: number, y: number, z: number) => h(HALL, x, y, z);
  const No = (x: number, y: number, z: number) => h(NORTH, x, y, z);
  const Ce = (x: number, y: number, z: number) => h(CELL, x, y, z);
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const dust = (key: string, at: V3, t0: number, life = 0.6, sz = 1) => { const u = (t - t0) / life; if (u >= 0 && u < 1) card(out, `${key}${Math.floor(u * 3)}`, 200, 140, puff(Math.floor(u * 3)), [at[0], at[1] + 0.2 + 0.2 * u, at[2]], (0.6 + 0.5 * u) * sz, (0.42 + 0.35 * u) * sz, { soft: true }); };
  const fl = (n: number) => Math.floor(t * n);
  /** the dead pope enthroned; slump 0..1 tips him sideways */
  const corpse = (slump = 0, sc = 1) => P({ i: 1, o: CORPSE, key: "corpse", at: Hl(0, 0.62, 4.9), fo: { mode: "sit", expr: "sleep", blink: 0, tilt: 0.12 + 0.25 * slump, headTilt: 0.2 + 0.3 * slump }, blob: false, scale: sc });
  const clergy = (n: number, react: number, rows = 2) => { for (let i = 0; i < n; i++) { const r = i % rows, side = (i >> 1) % 2 ? 1 : -1, x = side * (2.3 + 0.75 * ((i >> 2) % 2)), z = 2.55 - r * 2.0; P({ i: 20 + i, o: CARDINAL(i), key: `cd${i % 4}`, at: Hl(x, 0, z), fo: { mode: "sit", expr: ex<Expr>(t, [0, i % 3 ? "stern" : "nervous"], [react, i % 2 ? "shock" : "pained"]), tilt: 0.03 * Math.sin(t * 3 + i) }, blob: false }); } };
  const torchAt = (key: string, at: V3, w = 0.28) => card(out, `${key}${fl(10) % 4}`, 160, 420, torch(fl(10) % 4), at, w, w * 2.6);
  switch (id) {
    case 1: {
      // the hook: the dead pope enthroned; Stephen jabs at him; the gavel falls on "lost"
      corpse(t >= T_LOST ? 0.35 : 0);
      for (let i = 0; i < 2; i++) P({ i: 24 + i, o: CARDINAL(i), key: `cd${i}`, at: Hl(i ? 1.2 : -1.55, 0, 3.9), fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [T_LOST, "shock"]) } });
      P({ i: 2, o: STEPHEN, key: "st", at: Hl(-0.68, 0, 2.9), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [1.9, "pained"], [T_LOST, "grin"]), prop: t >= T_LOST ? "gavelDown" : t >= 1.9 ? "gavelUp" : "point", facing: 1 }, grab: t < 1.9 ? [Hl(-0.2, 1.4, 2.95)] : undefined });
            if (t >= T_LOST && t < T_LOST + 0.5) card(out, `stl${fl(12) % 2}`, 300, 200, stars(fl(12) % 2), Hl(-1.0, 2.3, 3.4), 0.9, 0.6);
      break;
    }
    case 2: {
      // the graveyard at night: the tomb, a lantern-lit fog, moths around the lamp
      card(out, `mo${fl(8) % 6}`, 300, 200, moths(fl(8) % 6), [14.8, 2.75, 1.6], 0.7, 0.46);
      for (let k = 0; k < 3; k++) card(out, `fog${k}`, 200, 140, puff(k), [10.5 + 1.6 * k + 0.3 * Math.sin(t + k), 0.25, 6.4 + 0.6 * k], 2.2, 0.5, { soft: true });
      break;
    }
    case 3: {
      // Stephen and his allies: cold, then furious on "hated"
      P({ i: 2, o: STEPHEN, key: "st", at: Hl(0, 0, 3.2), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_HATED, "pained"]), tilt: t >= T_HATED ? 0.05 * Math.sin(t * 14) : 0 }, grab: t >= T_HATED ? [Hl(-0.42, 1.62 + 0.05 * Math.sin(t * 14), 3.1)] : undefined });
      for (let i = 0; i < 2; i++) P({ i: 21 + i, o: CARDINAL(i + 1), key: `cd${i + 1}`, at: Hl(-0.68 + 1.36 * i, 0, 4.6), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_HATED, "grin"]) } });
      break;
    }
    case 4: {
      // the dig: two diggers swing picks, clods fly; Stephen points with a torch-bearer behind
      for (let i = 0; i < 2; i++) { const sw = (t * 1.6 + 0.5 * i) % 1, hit = sw > 0.5 ? 1 : 0; P({ i: 30 + i, o: DIGGER(i), key: `dg${i}`, at: [GRAVE[0] - 0.55 + 1.1 * i, 0, GRAVE[2] + 0.4 * i], fo: { mode: "stand", expr: i ? "tired" : "nervous", prop: ["pick", hit], facing: i ? -1 : 1 } }); if (sw > 0.5 && sw < 0.8) card(out, `cl${fl(12) % 3}`, 240, 160, clods(fl(12) % 3), [GRAVE[0] - 0.2 + 0.6 * i, 0.5, GRAVE[2] - 0.3], 0.8, 0.53); }
      P({ i: 2, o: STEPHEN, key: "st", at: [GRAVE[0] - 1.5, 0, GRAVE[2] - 0.1], fo: { mode: "stand", expr: "stern", facing: 1 }, grab: [[GRAVE[0] - 1.02, 1.25, GRAVE[2] - 0.15]] });
      P({ i: 32, o: GUARD, key: "gd", at: [GRAVE[0] + 1.45, 0, GRAVE[2] + 1.2], fo: { mode: "stand", expr: "nervous" }, grab: [[GRAVE[0] + 1.8, 1.3, GRAVE[2] + 1.15]] });
      torchAt("tc", [GRAVE[0] + 1.8, 1.55, GRAVE[2] + 1.1]);
      break;
    }
    case 5: {
      // robed and propped up: the body is lifted onto the throne; a puff on "robes"
      const u = smooth((t - 13.35) / 1.1);
      P({ i: 1, o: CORPSE, key: "corpse", at: Hl(0.4 * (1 - u), 0.5 + 0.12 * u, 4.9 - 0.8 * (1 - u)), fo: { mode: u < 1 ? "fall" : "sit", expr: "sleep", blink: 0, tilt: 0.12, headTilt: 0.2 }, roll: u < 1 ? 0.5 * (1 - u) : undefined, blob: false });
      for (let i = 0; i < 2; i++) P({ i: 40 + i, o: MONK, key: "monk", at: Hl(-0.72 + 1.44 * i + 0.3 * (1 - u), 0.5, 4.45), fo: { mode: "stand", expr: ex<Expr>(t, [0, "pained"], [T_ROBES, "nervous"]) }, grab: [Hl(0.4 * (1 - u) + (i ? 0.24 : -0.24), 1.3, 4.35)] });
      break;
    }
    case 6: {
      // the synod: the nave full of clergy, Stephen before the throne
      corpse(0.1);
      clergy(8, 99);
      P({ i: 2, o: STEPHEN, key: "st", at: Hl(-0.88, 0, 3.2), fo: { mode: "stand", expr: "stern", prop: t >= 16.6 ? "paperUp" : null, facing: 1 } });
      break;
    }
    case 7: {
      // Stephen shouts the charges: shaking, gavel up, pointing on each charge
      corpse(0.1);
      P({ i: 2, o: STEPHEN, key: "st", at: Hl(-1.4, 0, 3.2), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_SHOUT, "shock"], [T_PERJ, "pained"], [T_BREAK, "shock"]), prop: ex<string>(t, [0, "paperUp"], [T_SHOUT, "gavelUp"]) as never, tilt: 0.06 * Math.sin(t * 18), facing: 1 } });
      break;
    }
    case 8: {
      // the corpse can't talk (he slumps); the deacon creeps up beside the throne and answers for him
      corpse(smooth((t - 22.2) / 0.5));
      const u = smooth((t - (T_DEACON - 0.4)) / 0.8);
      P({ i: 3, o: DEACON, key: "dc", at: Hl(2.6 - 1.72 * u, u > 0.5 ? 0.5 : 0, 4.55), fo: u > 0 && u < 1 ? { mode: "march", phase: q(((t * 2.2) % 1), 30), lift: 40, expr: "nervous" } : { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [T_ANSW, "relief_open"], [25.6, "nervous"]), prop: t >= T_ANSW ? "point" : null, facing: -1 } });
      P({ i: 2, o: STEPHEN, key: "st", at: Hl(-0.98, 0, 3.2), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_TALK, "pained"], [T_ANSW, "stern"]), facing: 1 }, grab: [Hl(-0.52, 1.42, 3.25)] });
      break;
    }
    case 9: {
      // the verdict: the gavel crashes down, the parchment goes up
      corpse(0.4);
      clergy(8, T_GUILTY);
      P({ i: 3, o: DEACON, key: "dc", at: Hl(0.88, 0.5, 4.55), fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [T_GUILTY, "shock"]) } });
      P({ i: 2, o: STEPHEN, key: "st", at: Hl(-0.95, 0, 3.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_HELP, "grin"], [T_GUILTY, "laugh"]), prop: t >= T_GUILTY ? "paperUp" : t >= T_HELP ? "gavelUp" : null, facing: 1 }, grab: t < T_HELP ? [Hl(-0.5, 1.42, 3.45)] : undefined });
      if (t >= T_GUILTY - 0.05) { const k = pop(t, T_GUILTY - 0.05); card(out, "decree", 1000, 420, decree, Hl(-0.55, 2.6, 3.15), 1.2 * k, 0.5 * k); }
      break;
    }
    case 10: {
      // his acts into the fire: a monk feeds the brazier page after page; a flare on "wiped out"
      const big = t >= T_WIPED - 0.1 && t < T_WIPED + 0.8 ? 1.6 : 1;
      card(out, `fi${fl(10) % 4}`, 300, 300, fire(fl(10) % 4), Hl(1.35, 1.3 + 0.2 * (big - 1), 1.0), 0.65 * big, 0.65 * big);
      for (let k = 0; k < 5; k++) { const t0 = 30.4 + 0.45 * k, u = (t - t0) / 0.45; if (u >= 0 && u < 1) card(out, `pg`, 220, 280, page, Hl(1.8 - 0.42 * u, 1.45 + 0.5 * Math.sin(Math.PI * u) - 0.15 * u, 0.85 + 0.12 * u), 0.3, 0.38, { rot: 2 * u }); }
      P({ i: 40, o: MONK, key: "monk", at: Hl(2.25, 0, 0.95), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_WIPED, "grin"]) }, grab: [Hl(1.82, 1.32, 0.85)] });
      card(out, `pg`, 220, 280, page, Hl(1.78, 1.42, 0.84), 0.24, 0.3, { rot: 0.15 });
      P({ i: 2, o: STEPHEN, key: "st", at: Hl(0.55, 0, 2.4), fo: { mode: "stand", expr: "grin", prop: "point", facing: 1 } });
      break;
    }
    case 11: {
      // macro: the blessing hand; a glint slashes across on "cut"; the hand curls
      card(out, t >= T_CUT + 0.1 ? "handC" : "handO", 400, 400, hand(t >= T_CUT + 0.1), Hl(0.5, 1.3, 4.62), 0.42, 0.42);
      if (t >= T_CUT - 0.05 && t < T_CUT + 0.25) card(out, "slash", 700, 240, slash, Hl(0.5, 1.33, 4.55), 0.7, 0.24, { rot: -0.2 });
      break;
    }
    case 12: {
      // the Tiber: two men heave the body off the bridge; it falls; a huge splash and rings
      const t0 = T_THROWN;
      for (let i = 0; i < 2; i++) P({ i: 30 + i, o: DIGGER(i), key: `dg${i}`, at: No(-0.9 + 1.8 * i, 5.4, 13.7), fo: { mode: "stand", expr: t < t0 ? "nervous" : "shock", prop: t < t0 ? "hug" : "point", facing: i ? -1 : 1 }, blob: false });
      if (t < t0) P({ i: 1, o: CORPSE, key: "corpse", at: No(-1.05, 6.65, 13.55), fo: { mode: "fall", expr: "sleep", blink: 0 }, roll: 1.4, blob: false });
      else if (t < t0 + 0.9) { const pl = person(cam, { i: 1, o: CORPSE, okey: "corpse" }, No(0, 0, 0)[0], fallY(t, t0), No(0, 0, 13.4 - 0.9 * clamp01((t - t0) / 0.9))[2], { side: false, mirror: false }, { mode: "fall", expr: "sleep", blink: 0 }, {}, 1); pl.roll = 1.4 + 4 * (t - t0); out.places.push(pl); }
      const ts = t0 + 0.9, us = (t - ts) / 1.0;
      if (us >= 0 && us < 1) card(out, `sp${Math.min(3, Math.floor(us * 5))}`, 700, 600, splash(Math.min(3, Math.floor(us * 5))), No(0, 1.9, 12.5), 4.6, 3.9);
      if (us >= 0.3) for (let k = 0; k < 2; k++) { const r = 0.8 + 2.2 * clamp01((us - 0.3 - 0.4 * k) / 1.5); if (r > 0.8) card(out, `ring`, 200, 140, puff(2), No(0, 0.04, 12.5), r * 1.6, r * 0.5, { flat: true, soft: true }); }
      break;
    }
    case 13: {
      // Rome rises: an angry crowd with torches marches across the piazza
      for (let i = 0; i < 12; i++) { const row = i % 4, x = -7.0 + 0.42 * i + 3.2 * ((t - 39.0) / 3.07) * (1 + 0.06 * row), z = 2.3 + 0.95 * row; P({ i: 50 + i, o: CITIZEN(i), key: `cz${i % 6}`, at: [x, 0, z], fo: { mode: "march", phase: q(((t * 2.0 + 0.27 * i) % 1), 30), lift: 70, expr: ex<Expr>(t, [0, i % 2 ? "pained" : "stern"], [T_ROSE, i % 3 ? "shock" : "pained"]), prop: i % 3 === 0 ? "point" : null }, grab: i % 3 === 1 ? [[x + 0.35, 1.45, z - 0.05]] : undefined }); if (i % 3 === 1) torchAt(`tm${i % 2}`, [x + 0.35, 1.75, z - 0.05], 0.26); }
      break;
    }
    case 14: {
      // the cell: Stephen alone behind bars; a shadow at the door; the candle goes out
      P({ i: 2, o: STEPHEN, key: "st", at: Ce(0.02, 0, 0.2), fo: { mode: "stand", expr: ex<Expr>(t, [0, "sad"], [43.6, "nervous"], [T_STRANG - 0.3, "shock"]), tilt: 0.03 * Math.sin(t * 7) }, grab: [Ce(-0.3, 1.25, -0.85), Ce(0.33, 1.25, -0.85)] });
      card(out, "bars", 900, 1000, bars, Ce(0.1, 1.3, -0.9), 1.25, 1.4, { yaw: 0 });
      if (t < 44.25) card(out, `cf${fl(10) % 4}`, 300, 300, fire(fl(10) % 4), Ce(0.9, 0.42, 1.2), 0.14, 0.14);
      dust("cand", Ce(0.9, 0.3, 1.2), 44.25, 1.0, 0.5);
      break;
    }
    case 15: {
      // damnatio memoriae: in the dark nave a monk paints over the portrait until nothing is left
      const w = clamp01((t - 47.2) / 3.4);
      card(out, `por${Math.round(w * 16)}`, 600, 820, portrait2(w), Hl(0, 1.45, 3.4), 1.3, 1.78);
      P({ i: 40, o: MONK, key: "monk", at: Hl(1.0, 0, 3.05), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [T_DAMN, "grin"], [T_ERASE, "proud"]), prop: t >= 47.0 ? "brushUp" : null, facing: -1, tilt: t >= 47.0 ? 0.04 * Math.sin(t * 9) : 0 }, grab: t >= 47.0 ? [Hl(0.55 + 0.08 * Math.sin(t * 9), 0.95 + 0.85 * w, 3.1)] : undefined });
      break;
    }
    case 16: {
      // reburial: cardinals carry the coffin to the basilica; the notice goes up on the great door
      const u = clamp01((t - 51.5) / 3.6);
      if (u < 1) for (let i = 0; i < 4; i++) P({ i: 20 + i, o: CARDINAL(i), key: `cd${i}`, at: [2.4 - 2.4 * u + (i % 2) * 1.6, 0, 4.0 + 2.4 * u + (i >> 1) * 0.8], fo: { mode: "march", phase: q(((t * 1.6 + 0.25 * i) % 1), 30), lift: 40, expr: "soft" }, grab: [[2.4 - 2.4 * u + (i % 2) * 1.6 + 0.2, 1.68, 4.0 + 2.4 * u + (i >> 1) * 0.8 - 0.05]] });
      if (u < 1) card(out, "coffin", 760, 240, coffin, [3.2 - 2.4 * u, 1.95, 4.4 + 2.4 * u], 2.0, 0.63);
      icon("notice", 700, 520, notice, [0, 2.15, 8.66], T_BANNED - 0.15, 1.35, 1.0, 0, { yaw: Math.PI });
      if (t >= 56.4) { const v = smooth((t - 56.4) / 0.6); card(out, `bd${fl(8) % 2}`, 220, 180, bird(v < 1 ? fl(8) : 0), [-0.4 + 0.8 * (1 - v), 2.78 + 1.2 * (1 - v), 8.6], 0.32, 0.26); }
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void fxStars; void lerp; void sign; void stampMark; void arrowDown; void wordBurst; void TOMB; void T_DEAD; void T_DUG; void T_HORR; void T_PRISON; void T_CLEARED; void T_SAYING; void bubble; void scroll; void question; void smoke; void calendar;
  return out;
};
export { FPS };
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
