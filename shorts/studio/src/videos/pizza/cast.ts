// Half of London at One Front Door: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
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
const { Rm, at3, PX, PZ0, PZ1, FX } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#c98d62", "#e8b88e"];
/** Mario Fabbrini: stout, a big black moustache, a red neckerchief; whites and a toque at work, a black suit at the grave */
const MAR: Outfit = { jacket: "#fffaf0", pants: "#4a4a60", boots: "#2a2230", hat: "hair", hair: "#2c2028", moustache: "#2c2028", buttons: "#c8323a", skin: "#efc49c", build: "stout" };
const MARB: Outfit = { jacket: "#2c2838", pants: "#2c2838", boots: "#1a1620", hat: "fedora", cap: "#2c2838", hair: "#2c2028", moustache: "#2c2028", buttons: "#c8323a", skin: "#efc49c", build: "stout" };
const WORK = (v: number): Outfit => v % 2 ? { jacket: "#f4f0ec", pants: "#6a7a94", boots: "#2a2230", dress: ["#7ab0c0", "#e0a0a0", "#a8c080"][v % 3], hat: "mobcap", cap: "#fffaf0", hair: ["#8a5a34", "#3a2a22", "#d8a050"][v % 3], skin: SK[v % 4] } : { jacket: ["#7ab0c0", "#e0b060", "#a8c080"][v % 3], pants: "#5a6078", boots: "#2a2230", hat: "cap", cap: "#fffaf0", hair: ["#6a4028", "#2c2028", "#c88a4a"][v % 3], buttons: "#fffaf0", skin: SK[v % 4] };
const CANM: Outfit = { jacket: "#4a7ab0", pants: "#4a7ab0", boots: "#2a2230", hat: "cap", cap: "#4a7ab0", hair: "#b8622c", beard: "#b8622c", buttons: "#f0c040", skin: SK[0] };
const LAB: Outfit = { jacket: "#fbfcff", pants: "#5a6a84", boots: "#2a2230", hat: "long", hair: "#7a4a34", buttons: "#9ab0c4", skin: SK[3] };
const LAB2: Outfit = { jacket: "#fbfcff", pants: "#4a4a60", boots: "#2a2230", hat: "hair", hair: "#c8c4cc", moustache: "#c8c4cc", buttons: "#9ab0c4", skin: SK[2] };
const GROC: Outfit = { jacket: "#3f8a6a", pants: "#4a4a60", boots: "#2a2230", hat: "cap", cap: "#3f8a6a", hair: "#2c2028", buttons: "#fff6dc", skin: SK[2] };
const MOM: Outfit = { jacket: "#e8a040", pants: "#4a4a60", boots: "#2a2230", dress: "#c05a4a", hat: "long", hair: "#5a3424", skin: SK[1] };
const TRASH: Outfit = { jacket: "#e88a3a", pants: "#4a5a70", boots: "#2a2230", hat: "cap", cap: "#e8b840", hair: "#3a2a22", beard: "#6a4a38", buttons: "#fff6dc", skin: SK[0] };
const GOV: Outfit = { jacket: "#34405e", pants: "#34405e", boots: "#1a1620", hat: "hair", hair: "#8a7868", buttons: "#f0c040", skin: "#f2cda6" };
const BK = ["#2e2a3a", "#3a3448", "#27303f", "#40303a"];
/** the mourners: everybody in black */
const MO = (v: number): Outfit => v % 3 === 1 ? { jacket: BK[v % 4], pants: "#2a2230", boots: "#1a1620", dress: BK[(v + 1) % 4], hat: v % 2 ? "ladyhat" : "bonnet", cap: BK[(v + 2) % 4], hair: ["#8a5a34", "#3a2a22", "#d8a050", "#c8c4cc"][v % 4], skin: SK[v % 4] }
  : { jacket: BK[v % 4], pants: BK[(v + 1) % 4], boots: "#1a1620", hat: v % 4 === 2 ? "hair" : v % 4 === 3 ? "cap" : "fedora", cap: BK[(v + 1) % 4], hair: ["#6a4028", "#2c2028", "#c88a4a", "#c8c4cc"][v % 4], moustache: v % 5 === 0 ? "#6a4028" : undefined, beard: v % 5 === 2 ? "#8a5a34" : undefined, buttons: "#8a8494", skin: SK[v % 4], build: v % 4 === 0 ? "stout" : "adult" };
const DIG: Outfit = { jacket: "#c86a3a", pants: "#4a5a70", boots: "#2a2230", hat: "cap", cap: "#e8b840", hair: "#6a4028", buttons: "#fff6dc", skin: SK[1] };

// ---- effect drawings and props ----
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = puffDraw;
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a8d8f4", 7); };
const mark = (ch: string, c = "#ffd84a") => (p: Pen) => { const g = p.g; g.font = "bold 190px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 32; g.strokeText(ch, 110, 116); g.fillStyle = c; g.fillText(ch, 110, 116); };
const burst = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 4, 200, 200, 196); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,240,.7)"); gr.addColorStop(1, "rgba(255,255,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const shroomP = (p: Pen, x: number, y: number, s: number, r = 0) => { const g = p.g; g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); p.poly([[-13, 0], [13, 0], [15, 42], [-15, 42]], "#f0dcc0", 7); p.ell(0, 2, 44, 36, "#e4c49a", 7, 180, 360); p.stroke([[-44, 2], [44, 2]], 8, INKC); g.restore(); };
/** a pizza seen face on (400 x 400) */
const pizzaD = (hot: boolean) => (p: Pen) => { p.ell(200, 200, 186, 186, "#d8944a", 13); p.ell(200, 200, 156, 156, "#cc3a2a", 0); const L: P2[] = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283, r = 142 + 8 * Math.sin(a * 7) + 5 * Math.sin(a * 11); L.push([200 + r * Math.cos(a), 200 + r * Math.sin(a)]); } p.poly(L, hot ? "#ffd458" : "#f4d880", 0); for (const [x, y, r] of [[130, 130, 0.4], [250, 110, 2.1], [180, 220, 1.2], [280, 210, 4.1], [120, 260, 3.0], [230, 300, 5.2]] as const) shroomP(p, x, y, 0.72, r); };
/** the same pizza lying on something, seen at a slant (440 x 160) */
const pizzaS = (p: Pen) => { p.ell(220, 90, 206, 58, "#c07c38", 12); p.ell(220, 76, 206, 56, "#d8944a", 11); p.ell(220, 74, 172, 42, "#cc3a2a", 0); p.ell(220, 72, 160, 37, "#ffd458", 0); for (const [x, y] of [[130, 66], [200, 50], [250, 78], [310, 62], [180, 88]] as const) { p.ell(x, y, 25, 12, "#e4c49a", 6); p.ell(x, y - 2, 9, 4, "#c8a070", 0); } };
const toque = (p: Pen) => { for (const [x, y, r] of [[70, 80, 58], [150, 60, 66], [230, 80, 58]] as const) p.ell(x, y, r + 10, r + 10, INKC, 0); for (const [x, y, r] of [[70, 80, 58], [150, 60, 66], [230, 80, 58]] as const) p.ell(x, y, r, r, "#fffdf8", 0); p.poly([[62, 110], [238, 110], [232, 200], [68, 200]], "#fffdf8", 11); p.poly([[72, 96], [228, 96], [228, 118], [72, 118]], "#fffdf8", 0); p.stroke([[110, 100], [112, 150]], 6, "#d4ccd4"); p.stroke([[190, 100], [188, 150]], 6, "#d4ccd4"); };
const scarf = (p: Pen) => { p.poly([[14, 20], [186, 20], [172, 62], [100, 74], [28, 62]], "#d0343c", 10); p.poly([[84, 60], [116, 60], [136, 116], [102, 100], [66, 118]], "#d0343c", 9); };
/** a can of mushrooms; k = how far the lid and the sides have bulged (300 x 380) */
const canD = (k: number, skull = false) => (p: Pen) => { const s = 26 * k, t = 46 * k, L: P2[] = [], M: P2[] = []; for (let i = 0; i <= 12; i++) { const u = i / 12, b = Math.sin(u * Math.PI) * s; L.push([48 - b, 70 + 250 * u]); M.push([252 + b, 70 + 250 * u]); } p.poly([...L, ...M.reverse()], "#3f7a4c", 13); p.ell(150, 320, 102, 24 + t * 0.3, "#98a2b4", 11, 0, 180); p.ell(150, 180, 84 + s * 0.6, 80 + s * 0.4, "#fff2d4", 8); if (skull) skullP(p, 150, 172, 0.62); else shroomP(p, 150, 170, 1.15); p.poly([[48, 66], [252, 66], [252, 84], [48, 84]], "#c4ccd8", 0); p.ell(150, 68, 102, 25, "#c4ccd8", 11); if (k > 0.05) { p.ell(150, 62, 88, 22 + t, "#dfe5ee", 10, 180, 360); p.stroke([[110, 52 - t * 0.55], [140, 44 - t * 0.7]], 9, "#ffffff"); } else p.ell(150, 66, 76, 16, "#dfe5ee", 6); };
const skullP = (p: Pen, x: number, y: number, s: number) => { const g = p.g; g.save(); g.translate(x, y); g.scale(s, s); for (const a of [0.6, -0.6]) { g.save(); g.translate(0, 50); g.rotate(a); p.stroke([[-100, 0], [100, 0]], 36, INKC); p.stroke([[-100, 0], [100, 0]], 20, "#fffaf0"); g.restore(); } p.poly([[-34, 30], [34, 30], [30, 74], [-30, 74]], "#fffaf0", 10); p.ell(0, 0, 72, 62, "#fffaf0", 11); p.poly([[-30, 40], [30, 40], [28, 58], [-28, 58]], "#fffaf0", 0); p.ell(-28, 4, 19, 21, INKC, 0); p.ell(28, 4, 19, 21, INKC, 0); p.poly([[0, 26], [9, 42], [-9, 42]], INKC, 0); for (const X of [-12, 12]) p.stroke([[X, 54], [X, 72]], 7, INKC); g.restore(); };
/** down the microscope: little rods with nasty faces, wriggling (900 x 900) */
const scope = (ph: number) => (p: Pen) => { const g = p.g; p.ell(450, 450, 430, 430, "#2c2438", 30); p.ell(450, 450, 396, 396, "#a8cc58", 0); g.save(); g.beginPath(); g.arc(450, 450, 396, 0, 7); g.clip(); for (let i = 0; i < 9; i++) p.ell(150 + (i * 211) % 640, 140 + (i * 157) % 640, 60, 40, "rgba(240,255,170,.35)", 0); const B: [number, number, number, number][] = [[300, 260, 0.5, 1.15], [600, 300, -0.4, 1.3], [430, 480, 0.15, 1.7], [220, 560, 1.2, 1.05], [680, 560, 0.9, 1.15], [420, 740, -0.25, 1.25], [450, 130, 0.1, 0.85]];
  B.forEach(([x, y, r, s], i) => { const w = Math.sin(ph * 6.283 + i * 1.7); g.save(); g.translate(x + 14 * w, y + 9 * Math.cos(ph * 6.283 + i)); g.rotate(r + 0.13 * w); g.scale(s, s); for (const X of [-60, -20, 20, 60]) { p.stroke([[X, 34], [X + 9 * w, 62]], 8, INKC); p.stroke([[X, -34], [X - 9 * w, -62]], 8, INKC); } p.stroke([[-62, 0], [62, 0]], 88, INKC); p.stroke([[-62, 0], [62, 0]], 66, "#8a4aa4"); p.stroke([[-58, -16], [30, -16]], 12, "#b87ad0"); for (const X of [-24, 26]) { p.ell(X, -4, 17, 19, "#fffaf0", 6); p.ell(X + 5 * w, 0, 7, 8, INKC, 0); } p.stroke([[-46, -32], [-8, -20]], 10, INKC); p.stroke([[48, -32], [10, -20]], 10, INKC); p.poly([[-18, 18], [22, 18], [14, 32], [-10, 32]], "#fffaf0", 5); g.restore(); }); g.restore(); p.arc(450, 450, 396, 396, 200, 250, 20, "rgba(255,255,255,.7)"); };
const magnifier = (p: Pen) => { p.stroke([[206, 206], [330, 330]], 56, INKC); p.stroke([[206, 206], [330, 330]], 34, "#a8703c"); p.ell(130, 130, 104, 104, "#e2f0f8", 0); p.ell(130, 134, 66, 70, "#fffef8", 11); p.ell(138, 136, 26, 32, INKC, 0); p.ell(147, 122, 9, 10, "#ffffff", 0); p.arc(130, 130, 108, 108, 0, 360, 40, INKC); p.arc(130, 130, 108, 108, 0, 360, 20, "#f0c040"); p.arc(130, 130, 76, 76, 200, 250, 13, "#ffffff"); };
/** the lab mice (260 x 300): sitting up; mood 0 begging, 1 munching, 2 a shrug */
const mouseF = (mood: number, ph: number, ghost = false) => (p: Pen) => { const f = ghost ? "#eef6ff" : "#fffaf4", pk = ghost ? "#cfe0f6" : "#f0a8b0", w = Math.sin(ph * 6.283); if (!ghost) { p.stroke([[190, 262], [236, 250], [246, 206 + 10 * w]], 18, INKC); p.stroke([[190, 262], [236, 250], [246, 206 + 10 * w]], 8, pk); } if (ghost) p.poly([[70, 170], [190, 170], [206, 262 + 6 * w], [176, 246], [150, 270 - 6 * w], [122, 248], [92, 268 + 6 * w], [56, 256]], f, 10); else { p.ell(130, 214, 66, 70, f, 10); p.ell(130, 224, 38, 44, "#ffffff", 0); for (const s of [-1, 1]) p.ell(130 + s * 38, 278, 28, 13, pk, 8); }
  for (const s of [-1, 1]) { p.ell(130 + s * 58, 66, 40, 40, f, 10); p.ell(130 + s * 58, 68, 22, 22, pk, 0); } p.ell(130, 118, 72, 60, f, 10); for (const s of [-1, 1]) { if (mood === 1 && !ghost) p.arc(130 + s * 28, 114, 13, 10, 200, 340, 9); else { p.ell(130 + s * 28, 108, 10, 13, INKC, 0); p.ell(133 + s * 28, 103, 4, 4, "#ffffff", 0); } for (const d of [-8, 8]) p.stroke([[130 + s * 36, 134 + d * 0.5], [130 + s * 84, 130 + d]], 4, INKC); } p.ell(130, 130, 10, 8, "#e87a8c", 5); if (mood === 1) p.ell(130, 150, 9 + 4 * w, 7 + 3 * w, "#8a2c3a", 5); else if (mood === 2) p.stroke([[112, 152], [130, 147], [148, 152]], 7, INKC); else p.arc(130, 142, 15, 10, 15, 165, 7);
  if (mood === 2) for (const s of [-1, 1]) { p.stroke([[130 + s * 56, 196], [130 + s * 96, 186 - 7 * w], [130 + s * 108, 152 - 7 * w]], 26, INKC); p.stroke([[130 + s * 56, 196], [130 + s * 96, 186 - 7 * w], [130 + s * 108, 152 - 7 * w]], 13, f); } else { const y = mood ? 174 : 184 - 7 * w; if (mood) { p.poly([[84, 190], [176, 190], [130, 252]], "#ffd458", 9); p.stroke([[80, 188], [180, 188]], 18, "#d8944a"); p.ell(130, 210, 9, 7, "#e4c49a", 4); } for (const s of [-1, 1]) p.ell(130 + s * 34, y + (mood ? 14 : 0), 14, 12, f, 7); }
  if (ghost) { p.arc(130, 18, 46, 13, 0, 360, 20, INKC); p.arc(130, 18, 46, 13, 0, 360, 10, "#ffd84a"); } };
/** flat on its back, feet up (320 x 200) */
const mouseDead = (p: Pen) => { p.stroke([[262, 150], [304, 160], [312, 130]], 17, INKC); p.stroke([[262, 150], [304, 160], [312, 130]], 7, "#f0a8b0"); p.ell(190, 142, 86, 44, "#fffaf4", 10); for (const [x, y] of [[150, 104], [176, 98], [222, 100], [244, 108]] as const) { p.stroke([[x, y + 20], [x - 4, y - 26]], 20, INKC); p.stroke([[x, y + 20], [x - 4, y - 26]], 9, "#f0a8b0"); } p.ell(64, 172, 28, 18, "#f0a8b0", 9); p.ell(82, 136, 52, 42, "#fffaf4", 10); p.stroke([[50, 116], [70, 134]], 8, INKC); p.stroke([[70, 116], [50, 134]], 8, INKC); p.stroke([[88, 106], [106, 124]], 8, INKC); p.stroke([[106, 106], [88, 124]], 8, INKC); p.ell(34, 138, 9, 8, "#e87a8c", 5); p.poly([[52, 150], [70, 152], [58, 172]], "#e87a8c", 5); };
/** the garland: a ring of red gladioli and white carnations (400 x 400); w = how many whites are in */
const garland = (p: Pen) => { p.arc(200, 200, 132, 132, 0, 360, 84, INKC); p.arc(200, 200, 132, 132, 0, 360, 62, "#4a8a4e"); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, r = 132 + (i % 2 ? 14 : -12); flowerP(p, 200 + r * Math.cos(a), 200 + r * Math.sin(a), 32, i % 2 ? "#fffaf4" : "#d8283a"); } };
const flowerP = (p: Pen, x: number, y: number, r: number, c: string) => { p.ell(x, y, r + 7, r + 7, INKC, 0); for (let k = 0; k < 6; k++) { const b = k * 1.047; p.ell(x + r * 0.52 * Math.cos(b), y + r * 0.52 * Math.sin(b), r * 0.5, r * 0.5, c, 0); } p.ell(x, y, r * 0.34, r * 0.34, c === "#d8283a" ? "#8a1420" : "#f0e0c0", 0); };
const flower = (c: string) => (p: Pen) => { p.stroke([[70, 80], [76, 220]], 20, INKC); p.stroke([[70, 80], [76, 220]], 9, "#4a8a4e"); p.ell(98, 160, 25, 11, "#4a8a4e", 7, 0, 360, -30); flowerP(p, 70, 66, 50, c); };
const hanky = (p: Pen) => { p.poly([[20, 20], [130, 10], [150, 90], [96, 130], [60, 96], [16, 120]], "#ffffff", 10); p.stroke([[50, 40], [80, 90]], 6, "#c4cce0"); };
const pbox = (p: Pen) => { p.poly([[14, 14], [386, 14], [386, 300], [14, 300]], "#c22e2a", 14); p.ell(200, 176, 116, 104, "#ffd458", 10); p.ell(200, 176, 132, 118, null, 0); for (const [x, y, r] of [[150, 150, 0.4], [240, 140, 2.0], [200, 220, 4]] as const) shroomP(p, x, y, 0.62, r); p.poly([[40, 24], [360, 24], [360, 88], [40, 88]], "#fff6dc", 8); label(p, "PIZZA", 200, 58, 62, "#c22e2a", "sans-serif", 280); };
/** the way over: Yugoslavia, the ocean, Michigan (900 x 700); k = how far the line has gone */
const mapD = (k: number) => (p: Pen) => { const g = p.g; p.poly([[10, 10], [890, 10], [890, 690], [10, 690]], "#a8d0dc", 16); p.clip([[18, 18], [882, 18], [882, 682], [18, 682]], () => { for (const [x, y] of [[420, 180], [480, 520], [380, 430], [560, 260]] as const) p.stroke([[x, y], [x + 22, y - 12], [x + 44, y], [x + 66, y - 12]], 7, "#7cb0c4");
  p.poly([[0, 60], [120, 30], [260, 70], [330, 130], [372, 190], [330, 260], [290, 330], [276, 420], [220, 470], [170, 560], [120, 640], [0, 660]], "#f0d48c", 11); p.poly([[600, 100], [700, 40], [900, 30], [900, 560], [820, 540], [790, 470], [742, 520], [712, 440], [640, 440], [610, 520], [560, 500], [570, 400], [640, 350], [600, 290], [630, 220]], "#e8c078", 11); p.poly([[560, 210], [600, 170], [596, 250], [566, 262]], "#e8c078", 9);
  p.poly([[168, 250], [198, 214], [232, 240], [228, 300], [184, 312]], "#d8604a", 9); p.poly([[740, 350], [800, 340], [830, 400], [800, 440], [756, 400]], "#d8604a", 9); });
  label(p, "MICHIGAN", 158, 366, 50, INKC, "sans-serif", 236); label(p, "YUGOSLAVIA", 752, 476, 44, INKC, "sans-serif", 232); const n = 24, X = (u: number) => lerp(780, 204, u), Y = (u: number) => 390 - 130 * u - 250 * Math.sin(u * Math.PI) * 0.8; for (let i = 0; i < n * k; i++) { const u = i / n; p.stroke([[X(u), Y(u)], [X(u + 0.022), Y(u + 0.022)]], 24, INKC); p.stroke([[X(u), Y(u)], [X(u + 0.022), Y(u + 0.022)]], 13, "#d0343c"); }
  g.save(); g.translate(X(k), Y(k) - 34); p.arc(0, -36, 24, 24, 180, 360, 11, INKC); p.poly([[-46, -34], [46, -34], [46, 34], [-46, 34]], "#a8683a", 10); for (const x of [-24, 24]) p.stroke([[x, -34], [x, 34]], 9, "#f0c040"); g.restore(); };
const ladder = (p: Pen) => { p.poly([[30, 10], [110, 10], [110, 1190], [30, 1190]], "#ffd84a", 13); for (let i = 1; i < 18; i++) p.stroke([[34, 10 + i * 65.5], [i % 3 ? 66 : 106, 10 + i * 65.5]], 9, INKC); for (const [v, i] of [[6, 6], [12, 12], [18, 17]] as const) label(p, String(v), 70, 14 + i * 65.5 + 30, 50, "#c2282e", "sans-serif", 74); };
const report = (k: number) => (p: Pen) => { p.poly([[14, 20], [426, 20], [426, 560], [14, 560]], "#fffaf0", 13); p.poly([[150, 4], [290, 4], [290, 50], [150, 50]], "#98a4b4", 9); label(p, "MICE", 220, 100, 60); for (const y of [160, 210, 260]) p.stroke([[60, y], [y === 260 ? 260 : 380, y]], 12, "#a8a4b4"); if (k) { p.g.save(); p.g.translate(220, 410); p.g.rotate(-0.1); p.poly([[-186, -84], [186, -84], [186, 84], [-186, 84]], "#fffaf0", 14); label(p, "NOT", 0, -36, 70, "#2f8a4a", "sans-serif", 340); label(p, "BOTULISM", 0, 38, 74, "#2f8a4a", "sans-serif", 340); p.g.restore(); } };
const dog = (ph: number) => (p: Pen) => { const w = Math.sin(ph * 6.283); for (const [x, s] of [[100, 1], [140, -1], [260, 1], [300, -1]] as const) { p.stroke([[x, 170], [x + 22 * w * s, 236]], 32, INKC); p.stroke([[x, 170], [x + 22 * w * s, 236]], 18, "#c8864a"); } p.stroke([[80, 130], [30, 90 + 22 * w]], 28, INKC); p.stroke([[80, 130], [30, 90 + 22 * w]], 14, "#c8864a"); p.ell(200, 140, 126, 56, "#d8985a", 10); p.ell(340, 90, 56, 48, "#d8985a", 10); p.ell(388, 104, 32, 24, "#f0d0a0", 8); p.ell(412, 96, 11, 9, INKC, 0); p.ell(312, 92, 20, 40, "#8a5230", 8); p.ell(352, 80, 7, 9, INKC, 0); };
const steamD = (ph: number, a: number) => (p: Pen) => { const L: P2[] = []; for (let i = 0; i <= 14; i++) L.push([60 + 22 * Math.sin(i * 0.7 + ph * 6.283) * Math.min(1, i / 4 + 0.3), 280 - i * 18]); p.g.globalAlpha = a; p.stroke(L, 20, "#ffffff"); p.g.globalAlpha = 1; };
const mic = (p: Pen) => { p.stroke([[50, 300], [50, 90]], 20, INKC); p.stroke([[50, 300], [50, 90]], 9, "#98a4b4"); p.ell(50, 56, 32, 42, "#5a5468", 10); for (const y of [40, 56, 72]) p.stroke([[26, y], [74, y]], 5, "#98a4b4"); };
const phoneBox = (p: Pen) => { p.poly([[20, 40], [180, 40], [180, 330], [20, 330]], "#c2382e", 13); p.ell(100, 170, 56, 56, "#fffaf0", 9); for (let i = 0; i < 9; i++) { const a = 0.6 + i * 0.6; p.ell(100 + 38 * Math.cos(a), 170 + 38 * Math.sin(a), 8, 8, INKC, 0); } p.stroke([[40, 66], [160, 66]], 14, INKC); };
const beep = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) p.arc(30, 100, 40 + i * 42, 40 + i * 42, -40, 40, 22, INKC); for (let i = 0; i < 3; i++) p.arc(30, 100, 40 + i * 42, 40 + i * 42, -40, 40, 10, i <= k ? "#ffd84a" : "#fff6dc"); };
const { T_FACT, T_SWELL, T_BOT, T_MUSH, T_DIED, T_BACK, T_GARB, T_FUN2, T_DEEP, T_GOV, T_WORDS, T_RED, T_WHITE, T_PIZZA, T_COMMIT } = TT, PDd = TT.PD;
const FOLKN: Outfit = { jacket: "#4a8a9c", pants: "#5a5a74", boots: "#2a2230", hat: "cap", cap: "#d86a4a", hair: "#6a4028", buttons: "#fff6dc", skin: SK[1] };
const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (i: number, o: Outfit, key: string, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { if (Math.hypot(cam.pos.x - at[0], cam.pos.z - at[2]) < (i === 8 ? 0.5 : 1.0)) return; put(cam, out, t, { i, o, key, at, fo, ...extra }); };
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz); if (Math.hypot(cam.pos.x - x, cam.pos.z - z) < 1.2) return;
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, fo, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else put(cam, out, t, { i, o, key, at, fo: { mode: "stroll", phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, ...fo }, blob: false });
    blob(out, x, y, z, 1);
  };
  const flyers = (cx: number, cy: number, cz: number, n = 3, r = 9, c = "#3a3440", sc = 0.9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `b${c}${ph}`, 200, 120, bird(ph, c), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sc, sc * 0.6); } };
  const smoke = (key: string, at: V3, n: number, life: number, size: number, rise: number, dx: number, dz: number, c = "200,196,190", a0 = 0.8) => {
    for (let k = 0; k < n; k++) { const u = (((t / life + k / n) % 1) + 1) % 1, seed = (k % 5) + 1, a = q(a0 * (1 - u) * Math.min(1, u * 6), 10);
      card(out, `sm${key}${seed}${a}`, 400, 300, smokeDraw(seed, a, c), [at[0] + dx * u, at[1] + rise * u, at[2] + dz * u], size * (0.5 + u), size * 0.75 * (0.5 + u), { soft: true }); }
  };
  /** a point facing the lens, dz metres nearer to it than the card at `at` (for hand props over a figure) */
  const near = (at: V3, dx: number, dy: number, dn: number): V3 => { const ex2 = cam.pos.x - at[0], ez = cam.pos.z - at[2], l = Math.hypot(ex2, ez) || 1; return [at[0] + cam.right.x * dx + (ex2 / l) * dn, at[1] + dy, at[2] + cam.right.z * dx + (ez / l) * dn]; };
  /** something on a character's head or in his hands: offsets in the card's own plane, dn toward the lens */
  const held = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, dx: number, dy: number, dn: number, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, near(at, dx, dy, dn), w, (w * ch) / cw, extra);
  // a 1973 handset at the ear, its curly cord running off to the red wall phone
  const hset = (at: V3) => held("hset", 520, 520, (p) => {
    const c: [number, number][] = [[120, 330]]; for (let k = 0; k <= 200; k++) { const u = k / 200; c.push([120 + 380 * u + 13 * Math.sin(k * 0.44), 340 + 150 * Math.sin(u * 2.7) - 120 * u + 13 * Math.cos(k * 0.44)]); }
    p.stroke(c, 11, INKC); p.stroke(c, 5, "#e0483c");
    p.poly([[70, 60], [140, 70], [168, 190], [140, 310], [70, 324], [58, 262], [98, 250], [112, 190], [98, 132], [58, 122]], "#c8322c", 12);
  }, at, 0.5, 1.4, 0.09, 0.66);
  /** a tool whose pixel (ax, ay) sits in the raised hand of a waving arm */
  const tool = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, wd: number, rot: number, ax: number, ay: number, hx = 0.4, hy = 1.28) => { const k = wd / cw, ox = (cw / 2 - ax) * k, oy = (ay - ch / 2) * k, cs = Math.cos(rot), sn = Math.sin(rot); held(key, cw, ch, draw, at, hx + ox * cs - oy * sn, hy + ox * sn + oy * cs, 0.12, wd, { rot }); };
  const O3 = (x: number, y: number, z: number) => at3(s.set, x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
  const run2 = (i: number, rate = 2.1) => q((((t * rate + hh(i, 3)) % 1) + 1) % 1, 24);
  const wall = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, at, w, (w * ch) / cw, { yaw: 0, ...extra });
  const glowAt = (at: V3, w: number) => card(out, "gl", 400, 400, glowDraw, at, w, w, { soft: true });


  const fx2 = (key: string, w: number, h: number, d: (p: Pen) => void, at: V3, sz: number, extra: Partial<FxPlace> = {}) => card(out, key, w, h, d, at, sz, (sz * h) / w, extra);
  const sweat = (at: V3, n = 3) => { for (let k = 0; k < n; k++) { const u = (((t * 1.3 + k / n) % 1) + 1) % 1, sd = k % 2 ? 1 : -1; if (u < 0.8) held("drp", 60, 70, drop, at, sd * (0.26 + 0.24 * u), 1.6 + 0.22 * u - 0.7 * u * u, 0.12, 0.075, { rot: sd * 0.5 }); } };
  const dust = (key: string, at: V3, t0: number, w = 1.2, life = 0.8) => { const u = (t - t0) / life; if (u > 0 && u < 1) for (const sd of [-1, 0, 1]) card(out, `du${key}${q(u, 8)}${sd}`, 400, 300, smokeDraw(sd + 2, q(0.75 * (1 - u), 10), "226,206,180"), [at[0] + sd * w * (0.3 + 0.5 * u), at[1] + 0.12 + 0.25 * u, at[2] + 0.1], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); };
  const motes = (n: number, x: number, y: number, z: number, w: number, c = "rgba(255,236,190,.85)") => { for (let k = 0; k < n; k++) { const u = (((t * (0.08 + 0.08 * hh(k, 5)) + hh(k, 6)) % 1) + 1) % 1; card(out, "mt" + c, 32, 32, (p) => p.ell(16, 16, 9, 9, c, 0), [x + (hh(k, 7) - 0.5) * w + 0.1 * Math.sin(t + k), y + 2.4 * u - 1.2, z + (hh(k, 8) - 0.5) * 1.4], 0.03, 0.03, { soft: true }); } };

  const side = (i: number, o: Outfit, key: string, at: V3, so: SideOpts, mirror = false, bl = true) => { out.places.push(person(cam, { i, o, okey: key }, at[0], at[1], at[2], { side: true, mirror }, {}, { blink: lidAt(t, i), ...so })); if (bl) blob(out, at[0], O3(0, 0, 0)[1], at[2], 1); };
  const popF = (key: string, cw: number, ch: number, d: (p: Pen) => void, at: V3, w: number, t0: number, extra: Partial<FxPlace> = {}) => { const k = pop(t, t0); if (k > 0.02) fx2(key, cw, ch, d, at, w * k, extra); };
  const B0 = { blob: false };


  const steam = (n: number, at: V3, w: number, h = 0.7) => { for (let k = 0; k < n; k++) { const u = (((t * 0.5 + k / n) % 1) + 1) % 1, al = q(0.8 * Math.min(1, u * 5, (1 - u) * 3), 8), ph = PH(t + k * 0.21, 0.8, 6); if (al > 0.05) card(out, `stm${ph}${al}`, 120, 300, steamD(ph, al), [at[0] + (((k + 0.5) / n) - 0.5) * w, at[1] + 0.2 + 0.4 * u, at[2] + 0.04 * k], 0.24 * h, 0.6 * h, { soft: true }); } };
  const lab2 = (x: number, y: number, z: number) => Rm(2, x, y, z), F0 = (x: number, y: number, z: number) => Rm(0, x, y, z), C1 = (x: number, y: number, z: number) => Rm(1, x, y, z), G3 = (x: number, y: number, z: number) => Rm(3, x, y, z), U5 = (x: number, y: number, z: number) => Rm(5, x, y, z);
  /** Mario in his whites: the toque and the red neckerchief go on as cards */
  const mario = (at: V3, fo: FrontOpts) => { P(3, MAR, "mar", at, fo); held("toque", 300, 212, toque, at, 0.0, 1.77, 0.06, 0.52); held("scarf", 200, 124, scarf, at, 0, 1.13, 0.05, 0.34); };
  const marioB = (at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { P(3, MARB, "marb", at, fo, extra); held("scarf", 200, 124, scarf, at, 0, 1.13, 0.05, 0.32); };
  /** a mourner: sways, sniffs; hk = a handkerchief at the eyes */
  const mourn = (v: number, at: V3, expr: Expr, hk = false, extra: Partial<FrontOpts> = {}, fig: Partial<Fig> = {}) => { const s1 = Math.sin(t * 2.1 + v * 1.7); P(20 + v, MO(v), `mo${v}`, at, stand(expr, { headTilt: q(4 * s1, 4), ...(hk ? { wave: q(0.32 + 0.12 * Math.sin(t * 5 + v), 6) } : {}), ...extra }), fig); if (hk) tool("hnk", 170, 140, hanky, at, 0.3, 0.15 * Math.sin(t * 5 + v), 60, 110, 0.36, 1.22); };
  const PZ = (x: number, y: number, z: number, pitch: number, roll: number, yaw = 0, sc = 1) => veh("pizza", "", O3(x, y, z), yaw, { pitch, roll, s: sc });
  /** pizzas pouring off a tilted bed whose lip is at (x, z): down the tailgate, out, and into the pile at y1 */
  const pour = (x: number, z: number, n: number, t0: number, y1: number, rate = 0.8, sd = 0) => { for (let k = 0; k < n; k++) { const v = (t - t0) * rate - k / n, u = ((v % 1) + 1) % 1; if (v < 0) continue; const j = hh(k + sd * 17, 31), j2 = hh(k + sd * 17, 32), s1 = u * 1.25, out2 = 0.5 + 1.15 * s1 + 0.7 * j * s1, y = 0.95 - 0.35 * Math.min(1, u * 4) - 5.4 * Math.max(0, u - 0.18) ** 2 * (1 + 0.3 * j2) * 1.3; if (y < y1 - 0.1) continue; PZ(x + (j - 0.5) * 1.5 * (1 + 0.5 * u), y, z + out2, 0.7 + u * (5 + 4 * j), (j2 - 0.5) * 2.4 * u, j * 6); } };
  /** a pickup backed up to the pit: back = metres still to go; tilt 0..1 */
  const truck = (color: string, x: number, back: number, tilt: number, full = true) => { const z = PZ0 - 0.35 - back, b = back > 0.02 ? 0.015 * Math.sin(t * 24) : 0; veh("pickup", color, O3(x, b, z)); veh(full ? "bedload" : "bed", color, O3(x, 0.74 + b, z - 0.02), 0, { pitch: 0.62 * tilt }); };
  const puffs = (x: number, z: number, key: string) => smoke(key, O3(x, 0.35, z), 5, 0.9, 0.7, 0.6, -0.5, 0.2, "214,208,214", 0.7);

  switch (id) {
    case 1: { // the bottom of a grave, looking up
      for (const [v, x, z, e, hk] of [[1, -0.98, -11.6, "cry", 1], [2, 0.95, -11.65, "sad", 0], [10, -0.6, -12.7, "sad", 0], [8, 1.45, -12.9, "teary", 0], [5, -1.75, -12.9, "teary", 0]] as const) mourn(v, O3(x, 0.045, z), e as Expr, !!hk); { const at = O3(0.0, 0.045, -11.45); marioB(at, stand(ex<Expr>(t, [0, "sad"], [1.5, "teary"]), { headTilt: q(3 * Math.sin(t * 2), 4), wave: q(0.55 + 0.1 * Math.sin(t * 3), 6) })); if (t < 1.15) tool("fr", 140, 230, flower("#d8283a"), at, 0.3, 0.1, 74, 180); else { const u = (t - 1.15) / 1.1; if (u < 1.2) held("fr", 140, 230, flower("#d8283a"), O3(0.4 + 0.1 * u, 1.3 - 4.2 * u * u, -11.1 + 1.5 * u), 0, 0, 0.1, 0.34, { rot: 0.4 + 4 * u }); } } flyers(0, 7.5, -26, 3, 7); break;
    }
    case 2: { // the lid comes off the joke: pizza by the truckload
      for (const [c2, x, sd] of [["#c8483c", -2.3, 1], ["#4a86b0", 0.05, 2], ["#e0a840", 2.4, 3]] as const) { truck(c2, x, 0, 0.9); pour(x, PZ0 - 0.35, 26, 1.2, -2.2, 1.15, sd); } for (const [v, x, z, e, hk] of [[1, -4.7, -8.6, "shock", 0], [4, -4.9, -7.2, "cry", 1], [2, 4.75, -9.0, "shock", 0], [7, 4.9, -7.6, "cry", 1], [5, 5.6, -10.0, "teary", 0], [8, -5.7, -9.6, "shock", 0]] as const) mourn(v, O3(x, 0.045, z), e as Expr, !!hk); marioB(O3(-4.4, 0.045, -10.2), stand("teary", { prop: "salute" })); flyers(0, 9, -24, 3, 9); dust("d2", O3(0, -1.9, -8.6), 3.1, 2.4, 0.9); break;
    }
    case 3: { // Mario Fabbrini
      const at = F0(0.05, 0, -2.75), u = (((t - 5.75) * 0.95) % 1 + 1) % 1, h = 4 * u * (1 - u), k = q(0.5 + 0.4 * Math.sin((t - 5.75) * 0.95 * 6.283), 6); mario(at, stand(ex<Expr>(t, [0, "grin"], [6.95, "laugh"], [7.6, "grin"]), { wave: k, headTilt: 0 })); held("pzF", 400, 400, pizzaD(false), at, 0.42, 1.62 + 0.55 * h, 0.14, 0.56, { rot: 7 * u }); for (let k2 = 0; k2 < 6; k2++) { const x = -2.7 + ((k2 * 0.95 + t * 0.35) % 5.6); veh("pizza", "", F0(x, 0.905, -1.9), k2); } P(11, WORK(1), "wk1", F0(-1.75, 0, -3.0), stand("smile", { headTilt: q(5 * Math.sin(t * 3), 4), wave: q(0.4 + 0.2 * Math.sin(t * 6), 6) })); P(12, WORK(2), "wk2", F0(1.9, 0, -3.05), stand("smile", { headTilt: q(5 * Math.sin(t * 3 + 2), 4), prop: "hold" })); motes(10, F0(0, 1.6, -1.6)[0], 1.6, F0(0, 0, -1.6)[2], 3); break;
    }
    case 4: { // the way over
      const k = q(smooth((t - 8.25) / 1.15), 24), z = -1.0; card(out, `map${k}`, 900, 700, mapD(k), F0(0, 2.12, z), 1.62, 1.26, { yaw: 0, rot: -0.02 }); mario(F0(0.02, 0, -0.75), stand(ex<Expr>(t, [0, "smile"], [9.2, "grin"]), { wave: q(0.75 + 0.15 * Math.sin(t * 6), 6) })); break;
    }
    case 5: { // the factory
      const at = O3(FX - 1.4, 0, -5.6); mario(at, { mode: "dance", phase: q((((t * 0.9) % 1) + 1) % 1, 12), lift: 0, wave: 1, expr: ex<Expr>(t, [0, "grin"], [T_FACT, "laugh"]) }); P(11, WORK(1), "wk1", O3(FX + 1.0, 0, -7.4), stand("grin", { wave: q(0.6 + 0.3 * Math.sin(t * 7), 6) })); P(12, WORK(2), "wk2", O3(FX - 3.3, 0, -8.3), stand("grin", { wave: q(0.6 + 0.3 * Math.sin(t * 7 + 1), 6) })); P(13, WORK(3), "wk3", O3(FX + 2.3, 0, -8.8), stand("smile", { prop: "hold" })); smoke("ch", O3(FX + 7, 8.6, -19), 6, 3.2, 2.4, 2.6, 1.6, 0, "236,232,236", 0.8); flyers(FX, 10, -26, 3, 8); break;
    }
    case 6: { // the belt: pizza after pizza
      const sp = 1.35; for (let k = 0; k < 9; k++) { const x = -3.2 + (((k * 0.72 + (t - 12) * sp) % 6.48) + 6.48) % 6.48; if (x < 3.15) { veh("pizza", "", F0(x, 0.905, -1.72), k * 1.3, { s: 1.05 }); } } for (const [v, x] of [[1, -1.9], [2, -0.65], [5, 0.6], [3, 1.85]] as const) { const a = F0(x, 0, -2.85), p2 = (((t * 1.9 + v * 0.23) % 1) + 1) % 1; P(10 + v, WORK(v), `wk${v}`, a, stand(v % 2 ? "smile" : "grin", { headTilt: q(5 * Math.sin(t * 4 + v), 4), wave: q(0.25 + 0.35 * Math.abs(Math.sin(p2 * 3.14)), 6) })); for (const d of [0, 0.33, 0.66]) { const u = (p2 + d) % 1; fx2("shr", 100, 100, (p) => shroomP(p, 50, 44, 1, 0), F0(x + 0.36 - 0.1 * u, 1.32 - 0.38 * u * u, -2.2 + 0.36 * u), 0.13, { rot: 5 * u + v }); } } break;
    }
    case 7: { // the cannery
      const u = glide01((t - 15.3) / 1.3), at = C1(lerp(-1.9, -0.25, u), 0, -2.25); veh("crate", "", C1(lerp(-1.9, -0.25, u), 0.86 + 0.02 * Math.sin(t * 12), -1.95), 0, { s: 0.85 }); P(4, CANM, "can", at, { mode: "stroll", phase: run2(4), expr: "whistle", prop: "hold", headTilt: q(4 * Math.sin(t * 5), 4) } as FrontOpts); veh("can", "", C1(0.8, 0.88, -1.3), 0, { s: 1.15 }); veh("can", "", C1(1.15, 0.88, -1.2), 0.4, { s: 1.15 }); P(12, WORK(4), "wk4", C1(1.75, 0, -2.7), stand("neutral", { prop: "paper", headTilt: q(5 * Math.sin(t * 2), 4) })); motes(12, C1(0, 1.8, -1.6)[0], 1.7, C1(0, 0, -1.6)[2], 3); break;
    }
    case 8: { // and then they swell
      for (const [k2, x, z, w, t0] of [[0, -0.42, -1.45, 0.4, 17.75], [1, 0.42, -1.4, 0.42, 17.95], [2, 0.0, -1.1, 0.56, T_SWELL - 0.12]] as const) { const k = t < t0 ? 0 : q(clamp01((t - t0) / 0.16) * (1 + 0.1 * Math.sin((t - t0) * 22) * Math.exp(-(t - t0) * 4)), 10), j = t > 17.2 ? 0.012 * Math.sin(t * 46 + k2 * 2) : 0; fx2(`cn${k}`, 300, 380, canD(k), C1(x + j, 0.88 + w * 0.6, z), w * (1 + 0.1 * k)); } P(4, CANM, "can", C1(0.05, 0, -2.35), stand(ex<Expr>(t, [0, "neutral"], [17.6, "nervous"], [T_SWELL, "shock"]), { headTilt: q(4 * Math.sin(t * 3), 4) })); if (t > 17.5) sweat(C1(0.05, 0, -2.35), 3); if (t > T_SWELL - 0.05 && t < T_SWELL + 0.25) fx2("brst", 400, 400, burst, C1(0, 1.35, -1.2), 1.0 + 1.5 * (t - T_SWELL), { soft: true }); break;
    }
    case 9: { // the inspector
      const at = C1(-0.05, 0, -2.15), w = 0.5; P(5, LAB2, "l2", at, stand(ex<Expr>(t, [0, "stern"], [T_BOT, "shock"], [20.75, "nervous"]), { gr: [0.4 + 0.05 * Math.sin(t * 2), 1.2], headTilt: q(3 * Math.sin(t * 2), 4) })); { const m: V3 = C1(0.17 + 0.05 * Math.sin(t * 2), 1.4, -1.75); fx2("mag", 360, 360, magnifier, m, 0.52); } const k = pop(t, T_BOT - 0.05), sk = t > T_BOT - 0.05; fx2(sk ? "cnS" : "cn1", 300, 380, canD(1, sk), C1(-0.36, 0.88 + w * 0.6, -1.15), w * (sk ? Math.max(0.92, k) : 1)); fx2("cn1", 300, 380, canD(1), C1(0.72, 1.14, -1.35), 0.42); sweat(at, 2); break;
    }
    case 10: { // down the microscope
      const ph = PH(t, 1.4, 12); fx2(`scp${ph}`, 900, 900, scope(ph), C1(0, 1.55, -0.4), 1.04 + 0.02 * Math.sin(t * 5)); break;
    }
    case 11: { // the phone rings at the factory
      const at = F0(0.12, 0, -2.75); mario(at, stand(ex<Expr>(t, [0, "smile"], [23.95, "nervous"], [T_MUSH - 0.05, "shock"]), { gr: [0.35, 1.46] })); hset(at); wall("phb", 200, 370, phoneBox, F0(1.02, 1.62, -3.7), 0.42); if (t > 24.0) sweat(at, 3); const k = pop(t, T_MUSH - 0.1); fx2("cn1", 300, 380, canD(1), F0(-0.3, 1.17, -1.72), 0.4 * (t > T_MUSH - 0.1 ? Math.max(0.92, k) : 1)); for (let k2 = 0; k2 < 6; k2++) { const x = -2.7 + k2 * 0.95; if (Math.abs(x + 0.3) > 0.55) veh("pizza", "", F0(x, 0.905, -1.9), k2); } P(12, WORK(2), "wk2", F0(1.95, 0, -3.1), stand(t > T_MUSH ? "shock" : "neutral", { prop: "hold" })); break;
    }
    case 12: { // two lucky mice
      veh("cage", "", lab2(0, 0.96, -1.72)); const eat = t > 27.2; for (const s2 of [-1, 1]) { const ph = PH(t + s2 * 0.2, eat ? 3 : 1.6, 6), j = eat ? 0.02 * Math.abs(Math.sin(t * 12 + s2)) : 0.05 * Math.abs(Math.sin(t * 6 + s2)); fx2(`ms${eat ? 1 : 0}${ph}`, 260, 300, mouseF(eat ? 1 : 0, ph), lab2(s2 * 0.28, 1.01 + 0.27 + j, -1.7), 0.47); } const dn = smooth((t - 25.6) / 0.55), up = smooth((t - 27.0) / 0.3); if (up < 1) fx2("pzS", 440, 160, pizzaS, lab2(0, lerp(2.0, 1.14, dn), -1.42), 0.62 * (1 - 0.6 * up)); P(6, LAB, "lab", lab2(0.05, 0, -2.65), stand(ex<Expr>(t, [0, "smile"], [27.2, "nervous"]), { prop: t < 26.3 ? "hold" : "paper", headTilt: q(4 * Math.sin(t * 2.4), 4) })); break;
    }
    case 13: { // oh
      veh("cage", "", lab2(0, 0.96, -1.72)); for (const s2 of [-1, 1]) { const u = clamp01((t - T_DIED + 0.22 + s2 * 0.06) / 0.16); if (u <= 0) fx2(`ms1${PH(t, 2, 6)}`, 260, 300, mouseF(1, PH(t, 2, 6)), lab2(s2 * 0.28, 1.28, -1.7), 0.47); else fx2("msd", 320, 200, mouseDead, lab2(s2 * 0.29, 1.15 + 0.12 * Math.sin(Math.min(1, u) * 3.14), -1.6 + 0.02 * s2), 0.5 * s2, { rot: 0.4 * (1 - u) }); } P(6, LAB, "lab", lab2(-0.42, 0, -2.6), stand(ex<Expr>(t, [0, "nervous"], [T_DIED, "shock"]), { headTilt: q(4 * Math.sin(t * 5), 4) })); P(5, LAB2, "l2", lab2(0.33, 0, -2.95), stand(ex<Expr>(t, [0, "stern"], [T_DIED, "shock"], [29.6, "sad"]), { prop: "paper" })); break;
    }
    case 14: { // back they come
      P(7, GROC, "gro", G3(0.25, 0, -1.75), { mode: "stroll", phase: run2(7, 1.6), expr: ex<Expr>(t, [0, "nervous"], [T_BACK, "tired"]), gl: [-0.28, 0.6], gr: [0.28, 0.6] } as FrontOpts); for (let k = 0; k < 6; k++) { const w = 0.03 * Math.sin(t * 7 + k * 0.5) * k; held("pbx", 400, 316, pbox, G3(0.25, 0, -1.75), w * 0.7, 0.6 + k * 0.095, 0.1 + 0.004 * k, 0.6, { rot: w * 0.6 }); } for (let k = 0; k < 4; k++) { const s2 = (((t * 0.9 + k * 0.25) % 1) + 1) % 1; fx2("pbx", 400, 316, pbox, G3(-1.3 + k * 0.85, 0.92 + 0.95 * s2 - 0.2 * s2 * s2, -2.7), 0.46, { rot: 0.5 * Math.sin(k * 2 + s2 * 3) }); } P(32, WORK(4), "cu2", G3(1.12, 0, -1.9), stand("shock", { headTilt: q(5 * Math.sin(t * 4), 4), prop: "basket" })); break;
    }
    case 15: { // from inside the freezer
      const op = t > TT.T_ONLID + 0.1, at = Rm(4, 0.02, 0.5, -0.92); if (op) { P(8, MOM, "mom", at, stand(ex<Expr>(t, [0, "neutral"], [33.6, "shock"], [34.4, "sad"]), { headTilt: q(5 * Math.sin(t * 3), 4), gl: [-0.3, 0.66], gr: [lerp(0.02, 0.38, smooth((t - 34.0) / 0.5)), lerp(0.3, 0.9, smooth((t - 34.0) / 0.5))] })); smoke("frz", Rm(4, -0.35, 0.75, -0.55), 4, 1.6, 0.3, 0.25, 0.7, 0, "226,242,255", 0.22); } const u = smooth((t - 34.0) / 0.5); fx2("pbx", 400, 316, pbox, Rm(4, lerp(-0.13, 0.42, u), lerp(0.62, 1.55, u), lerp(-0.42, -1.1, u)), 0.44, { rot: lerp(-0.25, 0.1, u) }); fx2("ice1", 200, 160, (p) => { p.poly([[14, 40], [100, 12], [186, 44], [186, 146], [14, 146]], "#cfe8fa", 11); p.stroke([[40, 60], [70, 48]], 9, "#ffffff"); label(p, "PEAS", 100, 100, 54, "#2f8a4a", "sans-serif", 150); }, Rm(4, 0.3, 0.5, -0.45), 0.34, { rot: 0.18 }); break;
    }
    case 16: { // a garbage truck?
      const u = glide01((t - 34.7) / 1.2), x = FX + 3.4 - 2.1 * u; veh("garbage", "", O3(x + 0.6, 0.012 * Math.sin(t * 26), -9.0), Math.PI, { s: 0.92 }); veh("heap", "", O3(FX - 2.9, 0, -8.2)); { const at = O3(FX - 0.3, 0, -5.7), no = Math.sin(t * 9); mario(at, stand(ex<Expr>(t, [0, "sad"], [T_GARB - 0.1, "shock"], [36.75, "stern"]), { headTilt: 0, wave: t > 36.6 ? q(0.72 + 0.18 * no, 6) : 0 })); } P(9, TRASH, "tra", O3(FX + 1.05, 0, -6.6), stand(ex<Expr>(t, [0, "grin"], [36.9, "nervous"]), { wave: t < 36.8 ? q(0.6 + 0.3 * Math.sin(t * 7), 6) : 0.1, headTilt: q(5 * Math.sin(t * 3), 4) })); break;
    }
    case 17: { // no: a funeral
      const at = F0(0.05, 0, -2.75), dn = smooth((t - 37.35) / 0.5); P(3, { ...MARB, hat: "hair" }, "marn", at, stand(ex<Expr>(t, [0, "stern"], [T_FUN2 - 0.05, "sad"]), { gr: [0.35, 1.46] })); hset(at); held("scarf", 200, 124, scarf, at, 0, 1.13, 0.05, 0.32); held("fedo", 360, 180, (p) => { p.poly([[90, 110], [104, 30], [150, 16], [180, 30], [214, 14], [258, 32], [270, 110]], "#2c2838", 11); p.poly([[92, 86], [268, 86], [270, 114], [90, 114]], "#8a2430", 6); p.ell(180, 126, 164, 30, "#2c2838", 11); }, at, 0, lerp(2.5, 1.67, dn), 0.07, 0.62); wall("phb", 200, 370, phoneBox, F0(1.02, 1.62, -3.7), 0.42); break;
    }
    case 18: { // eighteen feet
      const w = t - 38.8, sw = 0.5 + 0.5 * Math.sin(w * 3.0 - 1.4); veh("digger", "", O3(-6.1, 0, -8.4)); veh("boom", "", O3(-5.4, 1.6, -8.4), 0, { roll: lerp(0.12, -0.75, sw) }); fx2("ldr", 140, 1200, ladder, O3(2.9, -PDd / 2 + 0.3, PZ0 + 0.35), 0.72, { yaw: 0 }); for (let k = 0; k < 10; k++) { const u = (((t * 1.3 + hh(k, 41)) % 1) + 1) % 1; card(out, `dc${k % 3}`, 100, 100, (p) => p.poly([[20, 30], [60, 14], [88, 50], [60, 86], [18, 70]], ["#9a6e48", "#84593a", "#a87448"][k % 3], 9), O3(-1.4 + (hh(k, 42) - 0.5) * 1.2, 1.2 - 5.5 * u * u, -8.4 + (hh(k, 43) - 0.5)), 0.24, 0.24, { rot: 6 * u + k }); } marioB(O3(1.3, 0.045, -11.7), stand(ex<Expr>(t, [0, "stern"], [T_DEEP, "smile"]), { prop: "point" })); P(10, DIG, "dig", O3(1.4, -5.5, -9.9), stand("grin", { wave: q(0.6 + 0.3 * Math.sin(t * 7), 6) })); mourn(2, O3(5.4, 0.045, -7.9), "shock"); break;
    }
    case 19: { // everybody
      const N: [number, number, number, number][] = [[4, -3.1, -21.6, 0], [1, 1.5, -20.6, 0], [2, -1.1, -20.8, 0], [7, 2.8, -22.2, 0], [5, 0.7, -22.6, 0], [8, -2.2, -23.0, 0], [10, 3.9, -24.4, 0], [11, -0.6, -24.8, 0], [13, 1.9, -25.4, 0], [14, -3.4, -25.6, 0], [16, 5.0, -26.4, 0], [17, -1.9, -27.4, 0], [19, 0.6, -27.8, 0]]; for (const [v, x, z] of N) walker(20 + v, MO(v), `mo${v}`, O3(x * 0.8 - 0.12 * (t - 41), 0, z + 1.3 + 1.15 * (t - 41)), -0.1, 1, v % 3 ? "sad" : "teary", 1.5, { prop: v === 4 ? "letter" : v === 1 ? "basket" : v === 2 ? "cane" : null }); flyers(2, 9, -34, 4, 10); break;
    }
    case 20: { // the governor
      veh("sedan", "", O3(12.2, 0, -19.6)); const out1 = glide01((t - 42.3) / 0.6), at = O3(lerp(12.5, 12.0, out1), 0, lerp(-18.6, -17.6, out1)); P(2, GOV, "gov", at, stand(ex<Expr>(t, [0, "smile"], [T_GOV + 0.35, "sad"]), { wave: t < T_GOV + 0.35 ? q(0.6 + 0.3 * Math.sin(t * 7), 6) : 0.1, headTilt: q(4 * Math.sin(t * 2.4), 4) })); P(21, MO(3), "mo3", O3(12.86, 0, -18.45), stand("stern", { prop: "salute" })); P(22, MO(5), "mo5", O3(11.34, 0, -18.6), stand("shock", { prop: "photo" })); { const f = (((t * 1.7) % 1) + 1) % 1; if (f < 0.15) fx2("brst", 400, 400, burst, O3(11.45, 1.3, -18.2), 0.9, { soft: true }); } break;
    }
    case 21: { // truck after truck
      const bk = [0, 0.1, 0.35].map((d) => 2.4 * (1 - glide01((t - 43.85 - d) / 1.3))); (["#c8483c", "#4a86b0", "#e0a840"] as const).forEach((c2, k) => { truck(c2, [-2.3, 0.05, 2.4][k], bk[k], 0); if (bk[k] > 0.05) puffs([-2.3, 0.05, 2.4][k] - 0.7, PZ0 - 0.6 - bk[k], `x${k}`); }); marioB(O3(-3.85, 0.045, -10.8), stand("stern", { wave: q(0.6 + 0.35 * Math.sin(t * 9), 6) })); mourn(2, O3(4.55, 0.045, -9.6), "sad"); mourn(1, O3(5.2, 0.045, -8.4), "teary", true); flyers(0, 9, -26, 3, 9); break;
    }
    case 22: { // into the dark
      for (const [c2, x, sd, t0] of [["#c8483c", -2.3, 1, 45.75], ["#4a86b0", 0.05, 2, 45.95], ["#e0a840", 2.4, 3, 46.2]] as const) { truck(c2, x, 0, smooth((t - t0) / 0.6)); pour(x, PZ0 - 0.35, 28, t0 + 0.35, -4.9 + 0.55 * (t - 45.6) + 0.6, 1.0, sd); } marioB(O3(-3.5, 0.045, -11.5), stand("teary", { prop: "salute" })); break;
    }
    case 23: { // a few words
      const at = O3(0, 0, -15.4); veh("podium", "", O3(0, 0, -14.75)); P(2, GOV, "gov", at, stand(ex<Expr>(t, [0, "sad"], [48.9, "stern"], [T_WORDS, "teary"]), { wave: q(0.42 + 0.22 * Math.sin(t * 4.2), 6), headTilt: q(4 * Math.sin(t * 2.6), 4) })); fx2("mic", 100, 310, mic, O3(-0.22, 1.26, -14.6), 0.11, { rot: -0.15 }); held("ppr", 160, 120, (p) => { p.poly([[10, 20], [150, 12], [146, 108], [14, 112]], "#fffaf0", 9); for (const y of [44, 64, 84]) p.stroke([[34, y], [124, y - 3]], 7, "#a8a4b4"); }, O3(0, 0, -15.0), 0.02, 1.16, 0.2, 0.34); mourn(4, O3(-1.35, 0, -16.6), "sad"); mourn(7, O3(1.35, 0, -16.7), "cry", true); mourn(2, O3(-2.6, 0, -17.4), "sad"); mourn(8, O3(2.7, 0, -17.5), "teary"); break;
    }
    case 24: { // over the pizza
      for (const [v, x, z, e, hk] of [[1, -1.0, -11.7, "cry", 1], [4, 0.1, -11.85, "teary", 0], [7, 1.15, -11.7, "cry", 1], [2, -2.05, -12.0, "sad", 0], [5, 2.15, -12.0, "sad", 0], [10, 0.65, -12.8, "teary", 0], [8, -0.5, -12.9, "cry", 0]] as const) mourn(v, O3(x, 0.045, z), e as Expr, !!hk); break;
    }
    case 25: { // the garland
      const u = glide01((t - 50.7) / 0.9), at = O3(lerp(-0.9, 0.05, u), 0.045, -11.75); marioB(at, { mode: u < 1 ? "stroll" : "stand", phase: run2(3, 1.5), expr: ex<Expr>(t, [0, "sad"], [T_RED, "teary"], [52.6, "cry"]), gl: [-0.31, 0.84], gr: [0.31, 0.84], headTilt: q(3 * Math.sin(t * 2.2), 4) } as FrontOpts); held("gar", 400, 400, garland, at, 0, 0.86 + 0.015 * Math.sin(t * 5), 0.14, 0.74); P(2, GOV, "gov", O3(1.45, 0.045, -12.2), stand("sad", { headTilt: q(4 * Math.sin(t * 2), 4) })); mourn(1, O3(-1.6, 0.045, -12.5), "cry", true); mourn(4, O3(2.4, 0.045, -12.7), "teary"); break;
    }
    case 26: { // red for the sauce, white for the cheese
      const u = clamp01((t - 53.2) / 0.55), y0 = 0.08, y = u < 1 ? 1.6 - (1.6 - y0) * u * u : y0; card(out, "gar", 400, 400, garland, O3(0, y + 0.12, -8.4), 1.25, 1.25, { rot: 0.25 * (1 - u) }); for (let k = 0; k < 12; k++) { const wh = k % 2, t0 = (wh ? T_WHITE - 0.25 : 53.25) + 0.06 * k, v = clamp01((t - t0) / 0.7); if (v <= 0) continue; const a = k * 2.4, r = 0.5 + 0.55 * hh(k, 51); fx2(wh ? "fw" : "fr", 140, 230, flower(wh ? "#fffaf4" : "#d8283a"), O3(r * Math.cos(a), 1.9 - (1.9 - y0 + 0.2 - 0.3 * hh(k, 52)) * v * v, -8.4 + 0.6 * r * Math.sin(a)), 0.3, { rot: a + 3 * (1 - v) }); } break;
    }
    case 27: { // lunch
      veh("table", "", O3(0, 0, 0.9)); for (const [x, k] of [[-1.5, 0], [1.5, 1]] as const) { fx2("plt", 200, 70, (p) => { p.ell(100, 36, 92, 26, "#fffaf0", 9); p.ell(100, 34, 58, 14, "#e4dce4", 0); }, O3(x, 0.93, 1.1), 0.4); void k; } { const u = glide01((t - 55) / 1.1), at = O3(lerp(-1.6, 0, u), 0, 0.0); marioB(at, { mode: u < 1 ? "stroll" : "stand", phase: run2(3, 1.6), expr: "smile", prop: "hold" } as FrontOpts); const up = smooth((t - 56.7) / 0.35); held("cloA", 360, 90, (p) => p.ell(180, 45, 168, 34, "#b8c0cc", 11), at, 0, 0.94, 0.18, 0.72); held("cloB", 360, 240, (p) => { p.ell(180, 206, 156, 176, "#d4dae4", 12, 180, 360); p.stroke([[24, 206], [336, 206]], 14, INKC); p.ell(180, 24, 16, 14, "#f0c040", 8); p.stroke([[86, 140], [120, 90]], 15, "#ffffff"); }, at, 0.0, 1.12 + 0.22 * up, 0.2, 0.6, { rot: 0.12 * up }); } P(2, GOV, "gov", O3(1.25, 0, 0.0), stand("sad", { headTilt: q(4 * Math.sin(t * 2), 4) })); mourn(1, O3(-1.75, 0, -0.35), "teary", true); mourn(4, O3(2.3, 0, -0.4), "sad"); mourn(7, O3(-2.7, 0, -0.9), "sad"); mourn(2, O3(0.85, 0, -1.2), "sad"); flyers(0, 8, -20, 3, 8); break;
    }
    case 28: { // ta-da
      veh("table", "", O3(0, 0, 0.9)); const k = pop(t, T_PIZZA - 0.08); fx2("pzS", 440, 160, pizzaS, O3(0, 1.02, 1.05), 1.15 * Math.max(0.2, k)); steam(5, O3(0, 1.0, 1.0), 0.8, 0.9); marioB(O3(0, 0, 0.05), stand(ex<Expr>(t, [0, "smile"], [T_PIZZA, "grin"]), { mode: "dance", phase: 0.25, lift: 0, wave: 0.8 } as Partial<FrontOpts>)); P(2, GOV, "gov", O3(0.98, 0, -0.1), stand(ex<Expr>(t, [0, "neutral"], [T_PIZZA + 0.15, "nervous"]), { headTilt: q(5 * Math.sin(t * 6), 4) })); mourn(1, O3(-0.98, 0, -0.1), t > T_PIZZA + 0.1 ? "shock" : "teary"); if (t > T_PIZZA) sweat(O3(0.98, 0, -0.1), 2); mourn(4, O3(1.8, 0, -0.6), t > T_PIZZA + 0.1 ? "shock" : "sad"); mourn(7, O3(-1.8, 0, -0.6), t > T_PIZZA + 0.1 ? "nervous" : "sad"); break;
    }
    case 29: { // the lab report
      const k = t > 60.7 ? 1 : 0, at = lab2(-0.35, 0, -2.65); P(6, LAB, "lab", at, stand(ex<Expr>(t, [0, "neutral"], [59.7, "nervous"], [60.7, "shock"]), { headTilt: q(4 * Math.sin(t * 2.4), 4), gr: [0.23, 1.08] })); held(`rep${k}`, 440, 580, report(k), at, 0.4, 1.38, 0.14, 0.5 * (k ? 0.85 + 0.15 * pop(t, 60.7) : 1), { rot: 0.05 }); P(5, LAB2, "l2", lab2(1.0, 0, -2.95), stand(ex<Expr>(t, [0, "stern"], [60.75, "shock"]), { wave: t > 60.7 ? 0.5 : 0, headTilt: q(4 * Math.sin(t * 3), 4) })); break;
    }
    case 30: { // two ghosts
      for (const s2 of [-1, 1]) { const ph = PH(t + 0.3 * s2, 0.9, 8), rise = smooth((t - 61.5 - 0.15 * (s2 + 1)) / 0.9); fx2(`gh${ph}`, 260, 300, mouseF(2, ph, true), lab2(s2 * 0.3, lerp(1.1, 2.06, rise) + 0.05 * Math.sin(t * 3 + s2), -1.65), 0.54); fx2("gl", 400, 400, (p) => { const g = p.g, gr = g.createRadialGradient(200, 200, 10, 200, 200, 196); gr.addColorStop(0, "rgba(190,220,255,.55)"); gr.addColorStop(1, "rgba(150,190,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); }, lab2(s2 * 0.3, lerp(1.1, 2.06, rise), -1.7), 1.1, { soft: true }); } veh("cage", "", lab2(0, 0.96, -1.72)); for (const s2 of [-1, 1]) fx2("msd", 320, 200, mouseDead, lab2(s2 * 0.29, 1.15, -1.66), 0.46 * s2); break;
    }
    case 31: { // nobody would ever know
      const x = -2.6 + 0.95 * (t - 63.4), at = O3(x, 0, -10.6); walker(33, FOLKN, "wlk", at, 1, 0, "whistle", 1.5); { const ph = PH(t, 2.2, 8), d = O3(x + 1.5, 0.33, -10.5); card(out, `dog${ph}`, 440, 260, dog(ph), d, 1.1, 0.65, { yaw: 0 }); blob(out, d[0], 0, d[2], 1.0); const a = O3(x + 0.35, 1.0, -10.45), bb = O3(x + 1.75, 0.5, -10.45); card(out, "lsh", 400, 200, (p) => { p.stroke([[10, 20], [150, 120], [390, 180]], 12, INKC); }, [(a[0] + bb[0]) / 2, (a[1] + bb[1]) / 2 + 0.05, a[2]], 1.4, 0.7, { yaw: 0 }); } flyers(2, 7, -26, 4, 9); break;
    }
    case 32: { // under the grass
      const x = -2.4 + 0.95 * (t - 66.0), ph = PH(t, 2.2, 8); walker(33, FOLKN, "wlk", U5(x, 0, -0.7), 1, 0, "whistle", 1.5); card(out, `dog${ph}`, 440, 260, dog(ph), U5(x + 1.5, 0.33, -0.6), 1.1, 0.65, { yaw: 0 }); card(out, "lsh", 400, 200, (p) => { p.stroke([[10, 20], [150, 120], [390, 180]], 12, INKC); }, U5(x + 1.05, 0.8, -0.55), 1.4, 0.7, { yaw: 0 }); for (const [wx, wy, k] of [[-3.35, -1.4, 0], [3.45, -2.7, 1]] as const) { const w = Math.sin(t * 4 + k * 2); card(out, `wrm${q(w, 6)}`, 240, 120, (p) => { const L: P2[] = []; for (let i = 0; i <= 12; i++) L.push([24 + i * 15, 60 + 24 * Math.sin(i * 0.8 + q(w, 6) * 1.5)]); p.stroke(L, 40, INKC); p.stroke(L, 25, "#f0a0a0"); p.ell(204, 50 + 24 * Math.sin(9.6 + q(w, 6) * 1.5), 6, 7, INKC, 0); }, U5(wx, wy, 0.1), k ? -0.62 : 0.62, 0.31, { yaw: 0 }); } break;
    }
    case 33: { // not guilty
      veh("stone", "", O3(0, 0, -9)); fx2("gar", 400, 400, garland, O3(0.62, 0.27, -8.5), 0.5, { rot: 0.1 }); { const k = pop(t, T_COMMIT + 0.1), a = smooth((t - T_COMMIT - 0.1) / 0.5); void k; if (a > 0) fx2("pzF", 400, 400, pizzaD(false), O3(0, 2.08 + 0.06 * Math.sin(t * 2.4), -9.05), 0.62 * a, { rot: 0.1 * Math.sin(t * 1.6) }); if (a > 0.5) fx2("hlo", 200, 80, (p) => { p.arc(100, 40, 82, 24, 0, 360, 24, INKC); p.arc(100, 40, 82, 24, 0, 360, 12, "#ffd84a"); }, O3(0, 2.5 + 0.06 * Math.sin(t * 2.4), -9.0), 0.42 * a); } for (let k = 0; k < 2; k++) { const a = t * 1.3 + k * 3, f2 = Math.abs(Math.sin(t * 13 + k)); fx2(`bf${k}${q(f2, 4)}`, 120, 100, (p) => { const w = 14 + 34 * q(f2, 4); p.ell(60 - w * 0.6, 40, w * 0.62, 32, k ? "#ff9ab0" : "#8ad0f0", 7); p.ell(60 + w * 0.6, 40, w * 0.62, 32, k ? "#ff9ab0" : "#8ad0f0", 7); p.stroke([[60, 20], [60, 76]], 11, INKC); }, O3((k ? -1 : 1) * (1.02 + 0.16 * Math.cos(a)), 1.5 + 0.4 * Math.sin(a * 1.6), -8.5 + 0.3 * Math.sin(a)), 0.17); } flyers(1, 6, -24, 3, 8); break;
    }
  }
  return out;
};
modern();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
