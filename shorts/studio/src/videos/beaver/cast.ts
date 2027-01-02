// "Robert Smalls" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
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
import { BVR, FEM, GERO, BOpts, BPal, drawBeaver, drawMule } from "./beavers";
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
// ---------------- our cast (all original designs) ----------------
const { W, Tn, Fd, Tr, Rm, DAM, YARD, PATH, FLOOD, SKY, X22, X23, T_PURP, T_LIVED, T_FLOOD, T_IDEA, T_HADP, T_PARA, T_CHEW, T_GROUND, T_POP, T_PICK, T_DROP, T_AGAIN, T_AGAIN2, T_CLIMB, T_PICKUP, T_GAVE, T_SAW, T_BACK, T_BOX, T_GERO2, T_FEM, T_LAND2, T_POP2, T_RAN, T_CASE } = TT;
const SK = ["#f7d9b8", "#efc49c", "#c88a5c"];
/** Elmo Heter: Fish and Game officer: a tan fedora, an olive shirt, rolled map or toy plane in hand */
const HET: Outfit = { jacket: "#6e8450", pants: "#b89a68", boots: "#4a2e24", hat: "fedora", cap: "#d8b878", hair: "#6a4428", belt: "#5a3424", buttons: "#ecd8a0", skin: SK[0] };
const RAN = (v: number): Outfit => ({ jacket: ["#b8a878", "#8a9a6a", "#a88a5c"][v % 3], pants: ["#5a6a4a", "#6a5a48"][v % 2], boots: "#4a2e24", hat: v % 2 ? "cap" : "fedora", cap: ["#8a6a44", "#5a6a4a", "#a88858"][v % 3], hair: "#4a2e20", moustache: v % 3 === 1 ? "#4a2e20" : undefined, belt: "#4a2e24", skin: SK[v % 3] });
const CAR = (v: number): Outfit => ({ jacket: ["#c8503c", "#3a6a9a", "#e0a03c"][v % 3], pants: ["#4a5a7a", "#5a5068"][v % 2], boots: "#5a3a28", hat: v % 2 ? "cap" : "hair", cap: "#e8dcc0", hair: ["#6a4428", "#2a1c1c", "#c88a48"][v % 3], belt: "#4a2e24", skin: SK[v % 3] });
const MAN: Outfit = { jacket: "#f4e6c8", pants: "#5a6a8a", boots: "#3a2a22", hat: "hair", hair: "#8a4a28", moustache: "#8a4a28", belt: "#6a3a28", buttons: "#c8503c", build: "stout", skin: SK[1] };
const WIF: Outfit = { jacket: "#d85a6a", pants: "#4a3a3a", boots: "#3a2a22", hat: "long", hair: "#c8863c", dress: "#d85a6a", skin: SK[0] };

const T = { NOROAD: TT.T_NOROAD, HADB: TT.T_HADB };
const EUL = new THREE.Euler(), tmp2 = new THREE.Vector3();
const glide01 = (x: number) => smooth(clamp01(x));
// ---- effect drawings ----
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const veilDraw = (seed: number, c = "250,250,255") => (p: Pen) => { const g = p.g; for (let i = 0; i < 9; i++) { const x = 90 + i * 78, y = 100 + 30 * Math.sin(seed * 2 + i * 1.7), r = 70 + 24 * Math.sin(i * 2.1 + seed); const gr = g.createRadialGradient(x, y, 4, x, y, r); gr.addColorStop(0, `rgba(${c},0.6)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1.5, 0.6); g.translate(-x, -y); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); } };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const robin = (p: Pen) => { p.poly([[24, 116], [70, 92], [70, 124]], "#5a4a58", 8); p.ell(116, 104, 58, 46, "#6a5a68", 9); p.ell(130, 116, 34, 32, "#e8743c", 0); p.ell(164, 62, 32, 30, "#6a5a68", 9); p.poly([[192, 56], [222, 66], [192, 76]], "#f0b840", 7); p.ell(172, 56, 6, 7, INKC, 0); for (const x of [104, 128]) p.stroke([[x, 148], [x, 176]], 7, "#c8863c"); };
/** the hole he chews: ragged wicker ends round a dark opening, the beaver seen through it, leaning out once it is big enough (1000 x 1000) */
const holeDraw = (o: BOpts, pal: BPal, r: number, up: number) => (p: Pen) => {
  const g = p.g, cx = 500, cy = 560, ring = (k: number, jag: number): [number, number][] => Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * 6.2832, m = k * (i % 2 ? 1 : 1 - jag) * (0.94 + 0.12 * hh(i, 9)); return [cx + 290 * r * m * Math.cos(a), cy + 250 * r * m * Math.sin(a)]; });
  p.poly(ring(1.12, 0.1), "#f0cf94", 12); const H = ring(1.0, 0.16); p.poly(H, "#3a2a26", 9);
  g.save(); g.beginPath(); H.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); if (up > 0) g.rect(0, 0, 1000, cy + 20); g.clip();
  const k = 0.8 + 0.12 * up; g.translate(cx - 300 * k, cy + 40 - 60 * up - 540 * k); g.scale(k, k); drawBeaver(o, pal)(p); g.restore();
};
const chips = (seed: number) => (p: Pen) => { for (let i = 0; i < 6; i++) { const a = seed * 2 + i * 1.05; p.poly([[100 + 60 * Math.cos(a), 100 + 60 * Math.sin(a)], [124 + 64 * Math.cos(a), 96 + 66 * Math.sin(a)], [116 + 60 * Math.cos(a), 116 + 62 * Math.sin(a)]], "#f0cf94", 5); } };
const splash = (u: number) => (p: Pen) => { for (let i = 0; i < 7; i++) { const a = Math.PI * (0.12 + 0.76 * (i / 6)), r = 60 + 110 * u, x = 200 - Math.cos(a) * r * 1.1, y = 230 - Math.sin(a) * r; p.ell(x, y, 20 * (1.1 - u), 26 * (1.1 - u), "#d8f0fa", 6); } };
const ring = (u: number) => (p: Pen) => { p.g.globalAlpha = 1 - u; p.arc(200, 100, 60 + 120 * u, 20 + 40 * u, 0, 360, 9, "#eefaff"); p.g.globalAlpha = 1; };
const moonDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 60, 200, 200, 200); gr.addColorStop(0, "rgba(255,248,220,0.55)"); gr.addColorStop(1, "rgba(200,210,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); g.fillStyle = "#fdf6dc"; g.beginPath(); g.arc(200, 200, 70, 0, 7); g.fill(); g.fillStyle = "#e8dcc0"; for (const [x, y, r] of [[180, 180, 14], [222, 206, 20], [190, 232, 10]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
const starsDraw = (p: Pen) => { const g = p.g; for (let i = 0; i < 90; i++) { const x = 1000 * hh(i, 1), y = 700 * hh(i, 2), r = 1.6 + 2.8 * hh(i, 3) ** 3; g.fillStyle = ["#ffffff", "#ffe9c0", "#cfe0ff"][i % 3]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
const fly = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, "rgba(255,250,170,1)"); gr.addColorStop(0.3, "rgba(230,255,120,.6)"); gr.addColorStop(1, "rgba(200,255,90,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); };
const eyesDraw = (blink: number, look: number) => (p: Pen) => { for (const s of [-1, 1]) { const x = 200 + s * 74, k = Math.max(0.06, 1 - blink); p.ell(x, 90, 50, 56 * k, "#fffbe8", 9); if (blink < 0.7) { p.ell(x + look * 16, 92, 22, 26 * k, "#1c1220", 0); p.ell(x + look * 16 + 8, 80, 8, 8 * k, "#ffffff", 0); } } };
const shine = (p: Pen) => { const g = p.g; g.translate(200, 200); for (let i = 0; i < 10; i++) { g.rotate(0.6283); g.fillStyle = "#ffe27a"; g.beginPath(); g.moveTo(-9, -120); g.lineTo(9, -120); g.lineTo(4, -180); g.lineTo(-4, -180); g.fill(); } g.fillStyle = "#fff6c8"; g.strokeStyle = INKC; g.lineWidth = 10; g.beginPath(); g.arc(0, -10, 62, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#a8a4b0"; g.fillRect(-28, 48, 56, 36); g.strokeRect(-28, 48, 56, 36); g.beginPath(); g.moveTo(-22, 44); g.lineTo(-10, 4); g.lineTo(0, 24); g.lineTo(10, 4); g.lineTo(22, 44); g.lineWidth = 7; g.stroke(); };
const broom = (p: Pen) => { p.band([[60, 20], [60, 330]], "#c89a5c", 16, 7, "round"); p.poly([[24, 330], [96, 330], [116, 460], [4, 460]], "#e8c05c", 9); for (const x of [34, 60, 86]) p.stroke([[x, 350], [x + (x - 60) * 0.4, 450]], 5, "#a8803c"); };
const ropeDraw = (p: Pen) => p.line([[10, 30], [120, 74], [290, 20]], "#a8683a", 17);

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1], f0 = t * FPS;
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (i: number, o: Outfit, key: string, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { if (Math.hypot(cam.pos.x - at[0], cam.pos.z - at[2]) < 1.0) return; put(cam, out, t, { i, o, key, at, fo, ...extra }); };
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz); if (Math.hypot(cam.pos.x - x, cam.pos.z - z) < 1.2) return;
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, fo, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else put(cam, out, t, { i, o, key, at, fo: { mode: "stroll", phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, ...fo }, blob: false });
    blob(out, x, y, z, 1);
  };
  /** a beaver card; scale 1 = 1.3 m tall, so 0.6 is about life-and-a-half */
  const bv = (i: number, pal: BPal, pk: string, at: V3, o: BOpts, sc = 0.6, extra: { mirror?: boolean; roll?: number; blob?: boolean } = {}) => {
    const o2 = { blink: lidAt(t, i), ...o }, d = cam.pos.distanceTo(tmp.set(at[0], at[1] + 0.6 * sc, at[2])) / sc;
    out.places.push({ key: `B|${pk}|${fkey(o2)}`, draw: drawBeaver(o2, pal), x: at[0], y: at[1], z: at[2], scale: sc, mirror: extra.mirror, roll: extra.roll, size: tier(d) });
    if (extra.blob !== false) blob(out, at[0], at[1], at[2], sc * 1.15);
  };
  const near = (at: V3, dx: number, dy: number, dn: number): V3 => { const ex2 = cam.pos.x - at[0], ez = cam.pos.z - at[2], l = Math.hypot(ex2, ez) || 1; return [at[0] + cam.right.x * dx + (ex2 / l) * dn, at[1] + dy, at[2] + cam.right.z * dx + (ez / l) * dn]; };
  const flyers = (cx: number, cy: number, cz: number, n = 3, r = 9, c = "#4a4458", sc = 0.9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `b${c}${ph}`, 200, 120, bird(ph, c), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sc, sc * 0.6); } };
  const puff = (key: string, at: V3, u: number, size: number, c = "226,206,170") => { if (u <= 0 || u >= 1) return; for (const sd of [-1, 0, 1]) { const a = q(0.8 * (1 - u), 8); card(out, `pf${key}${sd}${a}`, 400, 300, puffDraw(sd + 2, a, c), [at[0] + sd * size * (0.3 + 0.7 * u), at[1] + size * (0.12 + 0.2 * u), at[2] + 0.3], size * (0.6 + 0.8 * u), size * 0.6 * (0.6 + 0.8 * u), { soft: true }); } };
  /** rotate a local point the way placeCars does (YXZ) */
  const rotP = (at: V3, yaw: number, pitch: number, roll: number, x: number, y: number, z: number): V3 => { const v = tmp2.set(x, y, z).applyEuler(EUL.set(pitch, yaw, roll, "YXZ")); return [at[0] + v.x, at[1] + v.y, at[2] + v.z]; };
  /** a half-open box stands on its outer edges, so the hinge rides up; fully open, its trays settle into the grass */
  const lift = (open: number, sc = 1) => 0.42 * sc * Math.sin(Math.min(1.5, open)) * (1 - smooth((open - 0.62) / 0.7));
  /** the hinged box: open 0 shut .. 1.5 flat; tilted as one piece by pitch/roll about its own middle */
  const box = (at: V3, open: number, text = "", pitch = 0, roll = 0, sc = 1) => {
    const c = rotP([0, 0, 0], 0, pitch, roll, 0, 0.31 * sc, 0), o: V3 = [at[0] - c[0], at[1] + 0.31 * sc - c[1] + lift(open, sc), at[2] - c[2]];
    veh("half", text, o, 0, { pitch: pitch + open, roll, s: sc }); veh("half", text, o, Math.PI, { pitch: -pitch + open, roll: -roll, s: sc }); return o;
  };
  const chute = (at: V3, c: string, k = 1, roll = 0, sc = 1) => { const u = clamp01(k), w = lerp(0.12, 1, glide01(u)); veh("chute", c, rotP(at, 0, 0, roll, 0, 0.62 * sc, 0), 0.4, { s: w * sc, sy: lerp(5, 1, glide01(u)), roll }); };
  const plane = (at: V3, yaw: number, roll = 0, pitch = 0, sc = 1, spin = true) => { veh("beech", "", at, yaw, { roll, pitch, s: sc }); for (const sd of [-1, 1]) { const p2 = rotP(at, yaw, pitch, roll, sd * 2.45 * sc, -0.12 * sc, 2.78 * sc); veh("prop", "", p2, yaw, { pitch, s: sc, roll: spin ? (f0 * 0.9 + sd) % 6.283 : 0.5, lights: spin }); } };
  const mule = (at: V3, ph: number, panic: number, coat: string) => { const ph2 = q(((ph % 1) + 1) % 1, 16), pa = q(panic, 8); card(out, `mu${coat}${ph2}${pa}`, 1000, 900, drawMule(ph2, pa, coat), [at[0], at[1] + 1.27, at[2]], 2.9, 2.61); if (!panic) blob(out, at[0] - 0.1, at[1], at[2], 2.4); };
  /** one airfield drop: box and chute come down, land at t0, spring open, the silk settles behind */
  const drop = (x: number, t0: number) => {
    const y = TT.dropY(t, t0), sw = y > 0 ? 0.09 * Math.sin(t * 3.1) : 0, at = Fd(x + sw, 0.12 * 0 + y, 0), op = 1.42 * glide01((t - t0 - 0.05) / 0.2);
    box(at, op, "", 0, sw * 0.8); const k = 1 - glide01((t - t0) / 0.7);
    if (k > 0.1) chute([at[0] - 1.1 * (1 - k), at[1], at[2] - 1.6 * (1 - k)], "w", 1, sw * 0.8 + 0.5 * (1 - k), Math.max(0.2, k)); if (k < 0.6) veh("silk", "", Fd(x - 1.0, 0, -2.0), 0.3, { s: 1.1 - k * 0.6, sy: 1 + k });
    puff("d", Fd(x, 0, 0.3), (t - t0) / 0.6, 1.3); return op;
  };

  switch (id) {
    case 1: {
      const x = lerp(-9, 5, f0 / 64); plane(W(x * 0.8, SKY + 3.6, -8), Math.PI / 2, 0.12, 0.02); const c = TT.crate1(f0), r = 0.5 * Math.sin(t * 2.6 + 0.4) + 0.12; box(c, 0.42, "", 0.12 * Math.sin(t * 3), r, 1);
      const v = rotP(c, 0, 0, r, 0, 0.52, 0); bv(1, GERO, "g", [v[0], v[1], v[2]], { pose: "fall", eyes: "wide", mouth: "o", arms: "up", tilt: 0.12 * Math.sin(t * 9), look: Math.sin(t * 5) * 0.6 }, 0.62, { roll: r, blob: false });
      if (f0 > 10) for (let k = 0; k < 2; k++) { const c2 = TT.crate1(f0 - 26 - k * 20); if (f0 > 26 + k * 20) box([c2[0] - 1.6 - k, c2[1], c2[2] - 3], 0, "", 0.4 * k + t, 0.4 + t); }
      for (let k = 0; k < 9; k++) { const u = (t * 1.7 + hh(k, 5)) % 1, a = k * 0.7; card(out, "wl", 32, 300, (p) => { p.g.fillStyle = "rgba(255,255,255,.75)"; p.g.beginPath(); p.g.ellipse(16, 150, 5, 145, 0, 0, 7); p.g.fill(); }, W(2.6 * Math.cos(a), SKY - 9 + 10 * u, 6 + 2 * Math.sin(a)), 0.09, 1.6, { soft: true }); }
      break;
    }
    case 2: {
      const px = TT.plane2(t); plane(W(px, SKY + 0.4, 0), Math.PI / 2, 0.02 * Math.sin(t * 2), 0.02);
      [1.55, 2.12, 2.7, 3.26, 3.82].forEach((t0, k) => { const u = t - t0; if (u < 0) return; const x = TT.plane2(t0) + 1.55 + 11 * u * Math.exp(-u * 0.5) * 0.72, op = glide01((u - 0.4) / 0.45), y = SKY - 0.75 - 2.6 * Math.min(u, 0.55) ** 2 * 1.6 - 1.7 * Math.max(0, u - 0.55), sw = 0.2 * Math.sin(u * 4 + k), z = 1.5 + 0.5 * Math.min(1, u * 2); box(W(x, y, z), 0.32, "", 0, op ? sw : u * 2); if (u > 0.3) chute(W(x, y, z), k % 2 ? "o" : "w", op, sw * op); const v = rotP(W(x, y, z), 0, 0, op ? sw : u * 2, 0, 0.42, 0); bv(k + 2, k === 3 ? GERO : BVR[k % 3], k === 3 ? "g" : `b${k % 3}`, v, { pose: "sit", eyes: "wide", mouth: k % 2 ? "o" : "flat", look: 0.6 }, 0.5, { roll: op ? sw : u * 2, blob: false }); });
      break;
    }
    case 3: {
      const on = t > T_PURP; for (let k = 0; k < 3; k++) { const u = (t * 0.55 + k / 3) % 1; card(out, `cl${k}`, 800, 200, veilDraw(k), Rm(3, 5 - 10 * u, 0.6 + 0.6 * k, -7), 4.2, 1.3, { soft: true }); }
      P(1, HET, "het", Rm(3, 0.12, 0, -1.75), stand(ex<Expr>(t, [0, "neutral"], [T_PURP + 0.1, "smile_closed"]), { ...(on ? { wave: 0.75 } : { prop: "hold" as const }), headTilt: on ? 0.09 : -0.04, tilt: 1.2 * Math.sin(t * 3) })); break;
    }
    case 4: {
      const hm = (i: number): FrontOpts => stand("neutral", { prop: ["hammer", q(((t * 2.1 + hh(i)) % 1), 12)] as never });
      P(20, CAR(0), "ca0", Tn(1.9, 0, -3.2), hm(1)); P(21, CAR(1), "ca1", Tn(4.9, 0.3, -5.6), hm(2)); walker(22, CAR(2), "ca2", Tn(8.2 - 1.2 * (t - 5.3), 0, -1.4), -1, 0, "smile", 1.5); P(23, WIF, "wif", Tn(-6.6, 0.3, -3.7), stand("smile", { wave: q(0.5 + 0.5 * Math.sin(t * 6), 8) }));
      bv(3, BVR[0], "b0", Tn(-0.75, 0, 6.6), { pose: "back", tilt: 0.12 * Math.sin(t * 3) }, 0.8); bv(4, BVR[2], "b2", Tn(0.35, 0, 6.2), { pose: "back", tilt: -0.1 * Math.sin(t * 2.4 + 1) }, 0.66); flyers(4, 9, -30, 4, 9, "#fdf8ee", 1.2); break;
    }
    case 5: {
      const t1 = T_LIVED - 0.35, u = clamp01((t - t1) / 0.95), fall = 1.42 * u * u; veh("aspen", "", Tn(DAM + 0.55, 0.74, -0.4), 0, { roll: -fall, pitch: -0.08 * u });
      const ph = q((t * 1.7) % 1, 12); bv(1, BVR[0], "b0", Tn(DAM - 0.28, 0, -0.2), u < 0.35 ? { pose: "gnaw", ph, mouth: "chew" } : { pose: "sit", arms: "hip", eyes: "happy", mouth: "smile", tilt: 0.08 }, 0.82);
      if (u < 0.3) card(out, `ch${q((t * 6) % 1, 4)}`, 200, 200, chips(q((t * 6) % 1, 4) * 6), Tn(DAM + 0.36, 0.72, 0.1), 0.7, 0.7);
      bv(2, BVR[1], "b1", Tn(DAM - 2.4 + 0.55 * (t - 7.4), 0, 1.0), { pose: "walk", ph: q((t * 1.6) % 1, 12), mouth: "smile" }, 0.6); bv(4, BVR[2], "b2", Tn(DAM - 1.05, 0, -1.6), u > 0.3 ? { pose: "sit", arms: "up", eyes: "happy", mouth: "smile" } : { pose: "sit", arms: "twig", look: 0.6 }, 0.6); puff("t", Tn(DAM + 4.6, 0, -0.6), (t - t1 - 0.95) / 0.7, 2.2); break;
    }
    case 6: {
      const sh = Math.sin(t * 9) * (t > T_FLOOD ? 1 : 0.2); P(24, MAN, "man", Tn(YARD - 0.1, 0, 0), stand(ex<Expr>(t, [0, "shock"], [T_FLOOD, "angry"]), { prop: "hold", headTilt: q(0.07 * sh, 20), tilt: q(2.5 * sh, 4) }), { blob: false }); P(25, WIF, "wif", Tn(YARD - 0.6, 0.3, -3.8), stand("shock", { prop: "hug" })); card(out, "brm", 120, 480, broom, Tn(YARD + 0.1, 1.15, -3.6), 0.42, 1.7, { rot: 0.1 });
      for (const [x, z, k] of [[0, 0, 0], [0, 0, 0.5]] as const) { const u = q((t * 0.8 + k) % 1, 10); card(out, `rg${u}`, 400, 200, ring(u), Tn(YARD - 0.1 + x, FLOOD + 0.05, z + 0.1), 2.0, 1.1, { flat: true, soft: true }); }
      const x2 = YARD + 1.5 - 1.25 * (t - 9.6); bv(2, BVR[0], "b0", Tn(x2, FLOOD - 0.62, 2.9), { pose: "sit", arms: "twig", eyes: "happy", mouth: "smile", tilt: 0.06 * Math.sin(t * 5) }, 0.8, { blob: false }); for (const k of [0, 0.5]) { const u = q((t * 1.1 + k) % 1, 10); card(out, `rg${u}`, 400, 200, ring(u), Tn(x2 + 0.1, FLOOD + 0.06, 2.95), 1.5, 0.8, { flat: true, soft: true }); }
      bv(3, BVR[1], "b1", Tn(YARD - 3.7, 0.95, -0.4), { pose: "sit", arms: "up", eyes: "happy", mouth: "smile" }, 0.5, { blob: false }); break;
    }
    case 7: { flyers(2, 24, 4, 5, 9, "#3a3448", 1.5); for (let k = 0; k < 4; k++) card(out, `ms${k}`, 800, 200, veilDraw(k, "255,226,196"), W(-40 + 30 * k + 1.5 * t, 5 + k, -52 - 16 * k), 46, 9, { soft: true }); break; }
    case 8: {
      veh("pickup", "", Tr(-0.75, 0.1, -0.6), 0.5 + Math.PI * 0); const u = q(0.5 + 0.5 * Math.sin(t * 2.2), 8); P(1, HET, "het", Tr(0.42, 0.1, 2.3), stand(ex<Expr>(t, [0, "neutral"], [T.NOROAD, "tired"]), { prop: "paper", look: q(Math.sin(t * 2.4), 8), headTilt: q(0.08 * Math.sin(t * 2), 20) })); void u; bv(6, BVR[2], "b2", Tr(-0.4, 0.1, 3.15), { pose: "sit", arms: "hip", eyes: "half", look: 0.8, tilt: 0.08 * Math.sin(t * 2) }, 0.62); flyers(2, 9, -14, 3, 7); break;
    }
    case 9: {
      for (let k = 0; k < 3; k++) { const x = TT.mule9(t) - k * 3.5, bob = 0.05 * Math.sin((t * 1.1 + k * 0.3) * 12.566); mule(Tr(x, 0.1, 0), t * 1.1 + k * 0.3, 0, ["#a88468", "#8a7a80", "#b89468"][k]); veh("cage", "", Tr(x - 0.12, 1.5 + bob, 0.06), 0); bv(30 + k, k === 1 ? GERO : BVR[k], k === 1 ? "g" : `b${k}`, Tr(x - 0.0, 1.55 + bob, 0.02), { pose: "sit", eyes: "half", mouth: "pant", sweat: true }, 0.42, { blob: false }); }
      walker(26, RAN(0), "r0", Tr(TT.mule9(t) + 2.0, 0.1, 0.35), 1, 0, "tired", 1.1, { gl: [-0.24, 1.34] }); card(out, "rope", 300, 100, ropeDraw, Tr(TT.mule9(t) + 1.42, 1.36, 0.62), 0.8, 0.27); for (let k = 0; k < 4; k++) { const u = (t * 0.8 + k / 4) % 1; puff(`m${k}`, Tr(TT.mule9(t) - 1.4 - k * 2.6, 0.1, 0.3), u, 0.7); } break;
    }
    case 10: {
      const bob = 0.02 * Math.sin(t * 7); mule(Tr(PATH + 20.1, -0.42 + bob, -0.02), 0.1, 0, "#a88468"); veh("cage", "", Tr(PATH + 20, 1.08 + bob, 0)); bv(31, BVR[0], "b0", Tr(PATH + 20.115, 1.12 + bob, 0.02), { pose: "sit", eyes: "half", mouth: "pant", sweat: true, tilt: q(0.1 * Math.sin(t * 3), 30), look: q(Math.sin(t * 1.4) * 0.5, 8) }, 0.42, { blob: false }); break;
    }
    case 11: {
      const pn = 0.55 + 0.45 * Math.abs(Math.sin(t * 5)), u = clamp01((t - 17.85) / 1.3); mule(Tr(PATH + 40, 0.1, 0), t * 2.4, pn, "#a88468"); mule(Tr(PATH + 36.6, 0.1, -0.9), t * 2.1 + 0.4, pn * 0.8, "#8a7a80");
      const cx = PATH + 39.9 + 0.75 * u, cy = 2.3 + 5.0 * u - 4.4 * u * u; veh("cage", "", Tr(cx, cy, 0.9), 0, { roll: 2.4 * u }); bv(31, BVR[0], "b0", Tr(cx, cy + 0.06, 0.9), { pose: "fall", eyes: "wide", mouth: "o", arms: "up" }, 0.42, { roll: 2.4 * u, blob: false });
      P(26, RAN(0), "r0", Tr(PATH + 41.75, 0.1, 0.6), stand("shock", { gl: [-0.42 - 0.08 * Math.sin(t * 13), 1.86 + 0.1 * Math.sin(t * 11)], gr: [0.4 + 0.08 * Math.sin(t * 12), 1.9], over: false, tilt: q(8 + 5 * Math.sin(t * 13), 2) }), { roll: -0.12 + 0.05 * Math.sin(t * 13) }); for (let k = 0; k < 3; k++) puff(`q${k}`, Tr(PATH + 39 + k, 0.1, 0.5), (t * 1.6 + k / 3) % 1, 0.9); break;
    }
    case 12: case 13: {
      const idea = t > T_IDEA, fly2 = t > T_HADP - 0.35, a = (t - T_HADP) * 2.2; P(1, HET, "het", Rm(0, 0, -0.32, -1.5), stand(ex<Expr>(t, [0, "stern"], [T_IDEA, "shock"], [T_IDEA + 0.6, "smile"], [T_HADP, "grin"]), { prop: fly2 ? "mirrorUp" : idea ? "hold" : "paper", headTilt: q(idea ? 0.06 * Math.sin(t * 5) : 0.1 * Math.sin(t * 1.8), 30), look: fly2 ? 0.6 : 0 }), { blob: false });
      if (idea && t < T_IDEA + 0.7) { const k = pop(t, T_IDEA); card(out, "bulb", 400, 400, shine, near(Rm(0, 0, 0, -1.5), 0, 1.98, 0.3), 0.55 * k, 0.55 * k); }
      if (id === 12) plane(Rm(0, -0.62, 0.95, -0.7), 0.7, 0, 0, 0.07, false); else if (!fly2) plane(Rm(0, -0.62, 0.95, -0.7), 0.7, 0, 0, 0.07, false); else plane(Rm(0, 0.28 + 0.12 * Math.sin(a), 1.86 + 0.05 * Math.sin(a * 1.6), -0.95), 1.0 + 0.25 * Math.sin(a), 0.2 * Math.sin(a), -0.12, 0.062, false);
      bv(5, GERO, "g", Rm(0, 0.66, 0.84, -0.6), t > T.HADB && !fly2 ? { pose: "sit", arms: "salute", eyes: "open", mouth: "smile", tilt: 0.06 } : { pose: "sit", arms: "twig", eyes: fly2 ? "wide" : "half", mouth: fly2 ? "o" : "chew", ph: q((t * 1.2) % 1, 8), look: fly2 ? -0.7 : -0.4, lookY: fly2 ? -0.9 : 0 }, 0.44); break;
    }
    case 14: {
      const u = clamp01((t - T_PARA + 0.12) / 0.5), wv = 0.05 * Math.sin(t * 5); if (u > 0) { const k = glide01(u); veh("chute", "w", Rm(1, 0.42, lerp(-0.4, 0.12, k), -0.9), 0.3 + 0.1 * Math.sin(t * 2), { s: lerp(0.12, 0.46, k) * (1 + wv * 0.4), sy: lerp(1.2, 0.62, k), roll: wv }); }
      else veh("silk", "", Rm(1, 0, 0.7, -0.85), 0.2, { s: 0.36, sy: 1.6 });
      const xw = lerp(-2.4, -0.5, glide01((t - 23.8) / 1.4)); if (t < 25.2) walker(1, HET, "het", Rm(1, xw, 0, 0.1), 1, 0.2, "neutral", 1.5); else P(1, HET, "het", Rm(1, -0.5, 0, 0.1), stand(ex<Expr>(t, [0, "shock"], [T_PARA, "laugh"]), t < T_PARA ? { prop: "point", headTilt: 0.08 } : { gl: [-0.34, 1.86 + 0.08 * Math.sin(t * 9)], gr: [0.36, 1.9 + 0.08 * Math.cos(t * 9)], over: false, tilt: q(3 * Math.sin(t * 8), 2) } as never)); bv(5, GERO, "g", Rm(1, t < 25.85 ? -0.12 : 0.62, 0, t < 25.85 ? 0.75 : 0.35), t > T_PARA ? { pose: "sit", eyes: "wide", mouth: "o", lookY: -1, look: -0.4 } : { pose: "sit", arms: "hip", eyes: "half", look: -0.8 }, 0.66); break;
    }
    case 15: {
      veh("basket", "", Rm(2, -0.46, 0.9, -0.55), 0.12, { s: 0.72 }); P(1, HET, "het", Rm(2, 0.28, 0, -1.4), stand(ex<Expr>(t, [0, "smile_closed"], [29.0, "proud"]), { gl: [-0.62 + 0.05 * Math.sin(t * 5), 1.34 + 0.05 * Math.cos(t * 5)], gr: [-0.3, 1.02], headTilt: q(0.1 * Math.sin(t * 3), 30), tilt: q(2 * Math.sin(t * 4), 4) }), { blob: false }); for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2; card(out, "wd", 40, 400, (p) => p.line([[20, 20], [14, 200], [22, 380]], "#a8b050", 12), Rm(2, -0.52 + 0.18 * Math.cos(a + 1), 1.4 + 0.05 * Math.sin(a), -0.6), 0.05, 0.5, { rot: 0.4 * Math.sin(a) }); }
      bv(5, GERO, "g", Rm(2, 0.68, 0.9, -0.3), { pose: "sit", arms: "cross", eyes: "half", look: -0.8, tilt: q(0.06 * Math.sin(t * 2), 30) }, 0.42); break;
    }
    case 16: { // teeth first, then a ragged hole, then the whole beaver leans out of it
      const u0 = clamp01((t - 29.95) / (T_CHEW + 0.12 - 29.95)), on = t > T_CHEW + 0.12, u = t - T_CHEW - 0.12, ph = q((t * 1.8) % 1, 12), front2 = Rm(2, 0.12, 0.9, -0.215);
      veh("basket", "", Rm(2, 0.12, 0.9, -0.6), 0);
      const r2 = q(on ? 0.7 + 0.18 * glide01(u / 0.2) : 0.2 + 0.5 * u0, 20), up2 = q(on ? glide01(u / 0.28) : 0, 10), o: BOpts = { pose: "sit", arms: on ? "hip" : "twig", eyes: on && u > 0.5 ? "happy" : "open", mouth: on && u > 0.5 ? "smile" : "chew", ph, tilt: q(0.07 * Math.sin(t * 4), 30), blink: lidAt(t, 5) };
      card(out, `hol${r2}${up2}${fkey(o)}`, 1000, 1000, holeDraw(o, GERO, r2, up2), [front2[0], front2[1] + 0.33, front2[2]], 0.86, 0.86);
      const cu = on ? u : (t * 5) % 1; if (cu < 0.5) card(out, `ch${q(cu * 5, 1)}`, 200, 200, chips(q(cu * 5, 1)), [front2[0], front2[1] + 0.22 - 0.3 * cu * cu, front2[2] + 0.12], 0.36 + 0.5 * cu, 0.36 + 0.5 * cu); break;
    }
    case 17: {
      const sw = 0.14 * Math.sin(t * 2.2), at = W(0.35 * Math.sin(t * 2.2), SKY + 0.2, 0), hole = t > 32.3, seen = t > 33.15; veh(hole ? "basketh" : "basket", "", at, 0, { roll: sw, s: 1.25 }); chute(at, "o", 1, sw, 1.1);
      if (hole) { const v = rotP(at, 0, 0, sw, 0, 0.06, 0.3); bv(5, BVR[2], "b2", v, seen ? { pose: "sit", arms: "up", eyes: "wide", mouth: "o", lookY: t > T_GROUND ? -0.2 : 1, tilt: q(0.05 * Math.sin(t * 14), 30) } : { pose: "sit", arms: "twig", eyes: "happy", mouth: "chew", ph: q((t * 2) % 1, 12) }, 0.52, { roll: sw, blob: false }); }
      if (!seen) card(out, `ch${q((t * 6) % 1, 4)}`, 200, 200, chips(q((t * 6) % 1, 4) * 6), [at[0], at[1] + 0.1, at[2] + 0.62], 0.7, 0.7); flyers(1, SKY + 2.0, -12, 3, 5, "#fdf8ee", 1.0); break;
    }
    case 18: {
      const t0 = T_POP - 0.12, y = t < t0 - 0.42 ? 0.56 + 0.02 * Math.sin(t * 6) : Math.max(0, 0.56 * (1 - ((t - t0 + 0.42) / 0.42) ** 2)), op = t > t0 ? 1.42 * glide01((t - t0) / 0.18) : 0; box(Rm(2, 0, y, 0.95), op, "", 0, y > 0.3 ? 0.03 * Math.sin(t * 6) : 0); puff("w", Rm(2, 0, 0, 1.3), (t - t0) / 0.55, 0.9);
      P(1, HET, "het", Rm(2, 0.0, 0, 0.28), stand(ex<Expr>(t, [0, "smile_closed"], [T_POP, "shock"], [36.5, "proud"]), t < t0 - 0.3 ? { prop: "hold" } : t > 36.5 ? { wave: q(0.5 + 0.5 * Math.sin(t * 7), 8), headTilt: 0.08 } : {})); if (op > 0.7) { const u = clamp01((t - 36.35) / 0.3); bv(5, BVR[0], "b0", Rm(2, 0, lerp(-0.55, 0.05, glide01(u)), 0.98), { pose: "sit", arms: "up", eyes: "happy", mouth: "smile", tilt: q(0.08 * Math.sin(t * 6), 30) }, 0.52, { blob: false }); } break;
    }
    case 19: {
      const hx = lerp(-2.3, 0.62, glide01((t - 37.5) / 1.35)), at = Fd(hx, 0, -1.0); if (t < 38.85) walker(1, HET, "het", at, 1, 0.75, "stern", 1.5); else P(1, HET, "het", at, stand(ex<Expr>(t, [0, "smile"], [39.2, "proud"]), { prop: "point", headTilt: 0.08 }));
      const pals: [BPal, string][] = [[BVR[1], "b1"], [BVR[0], "b0"], [BVR[2], "b2"], [BVR[1], "b1"], [GERO, "g"]]; pals.forEach(([c, k], i) => { const g2 = k === "g", x = -2.8 + i * 1.0; bv(40 + i, c, k, Fd(x, 0, 0.02 * i), g2 ? { pose: "sit", arms: "cross", eyes: "half", mouth: "frown", look: q(Math.sin(t * 2) * 0.4, 6) } : { pose: "sit", arms: "salute", eyes: i === 3 ? "wide" : "open", mouth: "smile", look: t > T_PICK ? (x < 1.2 ? 0.9 : -0.9) : 0 }, g2 ? 0.66 : 0.6); });
      plane(Fd(7, 1.75, -15.5), -0.9, 0, 0, 1, false); void T_PICK; break;
    }
    case 20: { bv(5, GERO, "g", Fd(1.2, 0, 0), { pose: "sit", arms: "cross", pack: true, eyes: t > 40.5 ? "half" : "open", mouth: "smile", look: q(0.3 * Math.sin(t * 1.5), 8), tilt: q(0.05 * Math.sin(t * 1.8), 40) }, 0.78); plane(Fd(-2.6, 1.75, -15), 0.75, 0, 0, 1, false); flyers(1, 6, -18, 3, 6); break; }
    case 21: {
      const op = drop(0, T_DROP + 0.75); if (op > 0.9) bv(5, GERO, "g", Fd(0, 0.05, 0), { pose: "sit", pack: true, arms: "hip", eyes: "wide", mouth: "flat", look: q(Math.sin(t * 9) * 0.8, 6), tilt: q(0.12 * Math.sin(t * 11) * Math.max(0, 1 - (t - 42.7) * 1.6), 30) }, 0.6, { blob: false }); P(26, RAN(0), "r0", Fd(2.0, 0, -3.4), stand(t > T_DROP + 0.75 ? "grin" : "shock", { prop: "hold" })); P(27, RAN(1), "r1", Fd(-2.5, 0, -1.7), stand("smile", t > T_DROP + 0.75 ? { wave: q(0.5 + 0.5 * Math.sin(t * 8), 8) } : { look: 0.5 })); plane(Fd(26 - 8 * (t - 41.5), 17, -60), -Math.PI / 2, 0, 0, 1); break;
    }
    case 22: { const op = drop(X22, T_AGAIN + 0.3); if (op > 0.9) bv(5, GERO, "g", Fd(X22, 0.05, 0), { pose: "sit", pack: true, eyes: "half", mouth: "frown", tilt: q(0.1 * Math.sin(t * 12), 30) }, 0.6, { blob: false }); P(27, RAN(1), "r1", Fd(X22 - 3.4, 0, -3.6), stand(op > 0.5 ? "grin" : "shock", { gl: [-0.44, 1.84 + 0.08 * Math.sin(t * 10)], gr: [0.44, 1.84 + 0.08 * Math.cos(t * 10)], over: false })); break; }
    case 23: { const op = drop(X23, T_AGAIN2 + 0.22); if (op > 0.9) bv(5, GERO, "g", Fd(X23, 0.05, 0), { pose: "sit", pack: true, eyes: "angry", mouth: "frown", lookY: -0.6, tilt: q(0.08 * Math.sin(t * 12), 30) }, 0.6, { blob: false }); P(26, RAN(0), "r0", Fd(X23 + 1.5, 0, -2.6), stand("laugh", { prop: "hold" })); break; }
    case 24: {
      box(Fd(-1.0, 0, 0), 1.42); veh("silk", "", Fd(-2.0, 0, -2.0), 0.3, { s: 1.1 }); const up = t > T_PICKUP - 0.1, k = glide01((t - T_PICKUP + 0.1) / 0.22), w = clamp01((t - T_CLIMB + 0.45) / 1.35), at: V3 = up ? Fd(0.95, lerp(0.05, 0.46, k), lerp(0.45, 0.4, k)) : Fd(lerp(-1.0, 0.72, w), w < 0.28 ? 0.05 + 0.5 * Math.sin((w / 0.28) * Math.PI) : 0, lerp(0, 0.5, w));
      P(26, RAN(1), "r1", Fd(up ? 0.95 : lerp(2.6, 1.0, glide01((t - 45.7) / 1.3)), 0, 0.12), stand(ex<Expr>(t, [0, "smile"], [T_PICKUP, "grin"]), { ...(up ? { gl: [-0.24, lerp(0.45, 0.8, k)] as [number, number], gr: [0.24, lerp(0.45, 0.8, k)] as [number, number] } : { gl: [-0.3, 0.8] as [number, number], gr: [0.3, 0.8] as [number, number], over: false }), tilt: q(up ? 0 : 3 * Math.sin(t * 9), 4) }));
      if (w > 0 && !up) bv(5, GERO, "g", at, { pose: "walk", ph: q((t * 2.2) % 1, 12), eyes: "open" }, 0.72); else bv(5, GERO, "g", at, up ? { pose: "fall", arms: "hip", eyes: t > 47.8 ? "half" : "wide", mouth: t > 47.8 ? "frown" : "o", pack: true } : { pose: "sit", pack: true, eyes: "open", look: 0.8 }, up ? 0.56 : 0.6, { blob: false }); break;
    }
    case 25: { const g3 = t > T_GAVE; box(Fd(0.95, 0, -0.35), 1.42); veh("silk", "", Fd(1.6, 0, -2.4), 0.3, { s: 1.1 }); bv(5, GERO, "g", Fd(0, 0, 0.4), { pose: "sit", pack: true, arms: g3 ? "chest" : "hip", eyes: "half", mouth: "frown", look: g3 ? 0 : q(Math.sin(t * 2), 6), lookY: g3 ? 0.7 : 0, tilt: q(g3 ? 0.13 * glide01((t - T_GAVE) / 0.4) : 0.05 * Math.sin(t * 6), 40) }, 0.72); flyers(-2, 6, -16, 3, 5); break; }
    case 26: {
      const run = glide01((t - 50.5) / 2.2); [1, 2].forEach((k) => walker(26 + k, RAN(k), `r${k}`, Fd(lerp(-2.9 + k * 1.5, -0.8 + k * 1.05, run), 0, lerp(-11, -2.7, run) - 0.6 * (k % 2)), 0.15, 1, "grin", 2.4));
      const w = clamp01((t - T_SAW - 0.55) / 0.85), inn = t > T_BACK + 0.25, op = 1.42 * (1 - glide01((t - T_BOX + 0.15) / 0.3)); box(Fd(0.42, 0, 0.1), Math.max(0.0, op), "GERONIMO"); if (w <= 0) bv(5, GERO, "g", Fd(-0.75, 0, 0.5), { pose: "sit", pack: true, eyes: t > T_SAW ? "wide" : "half", mouth: "flat", look: t > T_SAW ? 1 : 0, lookY: -0.4, arms: "chest" }, 0.66); else if (!inn) { const x = lerp(-0.75, 0.4, w); bv(5, GERO, "g", Fd(x, w > 0.55 ? 0.42 * Math.sin(((w - 0.55) / 0.45) * Math.PI) + 0.05 : 0, lerp(0.75, 0.1, w)), { pose: "walk", ph: q((t * 2) % 1, 12), eyes: "open" }, 0.62); } else if (op > 0.25) bv(5, GERO, "g", Fd(0.42, 0.05 - 0.4 * (1 - op / 1.42) + lift(op), 0.12), { pose: "sit", pack: true, arms: "cross", eyes: "half", mouth: "flat", lookY: 0 }, 0.58, { blob: false }); break;
    }
    case 27: {
      const yaw = 1.9; plane(W(-34 + 9 * (t - 53.3), SKY - 4, -70), yaw, 0.06); for (let k = 0; k < 40; k++) { const x = -34 + 68 * hh(k, 1), z = -78 + 96 * hh(k, 2), y = SKY - 14 - 62 * hh(k, 3) - 2.2 * (t - 53.4), sw = 0.13 * Math.sin(t * 1.6 + k * 1.3); const at = W(x + 0.5 * Math.sin(t * 1.6 + k), y, z); if (Math.hypot(at[0] - cam.pos.x, at[1] - cam.pos.y, at[2] - cam.pos.z) < 13) continue; hang(at, k, sw); }
      [[-3.4, -7, 0.3], [3.0, -10.5, 1.9], [-1.0, -18, 3.2], [5.4, -17, 4.4]].forEach(([dx, dz, p0], i) => { const at = W(-2 + dx * 1.2 + 0.4 * Math.sin(t + p0), SKY - 27 - i * 5 - 2.2 * (t - 53.4), 34 + dz); hang(at, 50 + i, 0.12 * Math.sin(t * 1.6 + p0)); }); break;
    }
    case 28: { const sw = 0.1 * Math.sin(t * 1.4), at = W(0.3 * Math.sin(t * 1.4), SKY - 3.2 - 0.35 * (t - 56.8), 0); box(at, 0.55, "", 0, sw); chute(at, "w", 1, sw); for (let k = 0; k < 4; k++) hang(W(-22 + 13 * k, SKY - 12 - 7 * ((k * 5) % 3), -46 - 12 * k), 60 + k, 0.1 * Math.sin(t * 1.6 + k)); flyers(6, SKY + 1, -40, 4, 10, "#5a3a4a", 1.5); break; }
    case 29: case 30: {
      for (let k = 0; k < 3; k++) { const u = (t * 0.55 + k / 3) % 1; card(out, `cl${k}`, 800, 200, veilDraw(k), Rm(3, 5 - 10 * u, 0.6 + 0.6 * k, -7), 4.2, 1.3, { soft: true }); }
      const br = 0.012 * Math.sin(t * 26); box(Rm(3, -0.42, br, -1.0), 0.32, "GERONIMO"); bv(5, GERO, "g", Rm(3, -0.42, 0.42 + br, -1.0), { pose: "sit", pack: true, eyes: "half", mouth: t > T_FEM ? "smile" : "flat", look: t > T_GERO2 + 0.6 ? 0.9 : 0, tilt: q(0.05 * Math.sin(t * 3), 40) }, 0.5, { blob: false });
      box(Rm(3, 1.02, br, -1.0), 0.32, "LADIES", 0, 0, 1.12); [0, 1, 2].forEach((k) => bv(70 + k, FEM[k], `f${k}`, Rm(3, 0.68 + 0.34 * k, 0.58 + br + 0.025 * Math.sin(t * 5 + k * 2), -1.0 - 0.02 * k), { pose: "sit", eyes: k === 1 && t > T_FEM ? "happy" : "open", mouth: "smile", look: -0.9, tilt: q(0.08 * Math.sin(t * 3.4 + k * 2), 30) }, 0.4, { blob: false }));
      if (id === 29) P(1, HET, "het", Rm(3, 0.2, 0, -1.95), stand(ex<Expr>(t, [0, "smile"], [T_GERO2, "proud"]), { wave: q(0.6 + 0.3 * Math.sin(t * 5), 8), headTilt: 0.06 }), { blob: false }); break;
    }
    case 31: {
      const t0 = T_LAND2 + 0.12, y = TT.dropY(t, t0, 5), k = 1 - glide01((t - t0) / 0.7), op = 1.42 * glide01((t - T_POP2) / 0.25), at = W(0, y, 0); box(at, op, "", 0, 0, 1.3); if (k > 0.1) chute([at[0] + 1.0 * (1 - k), at[1], at[2] - 1.6 * (1 - k)], "o", 1, -0.5 * (1 - k), Math.max(0.2, k)); if (k < 0.6) veh("silk", "", W(1.6, 0, -2.2), 0.3, { s: 1.1 - 0.6 * k, sy: 1 + k }); puff("d", W(0, 0, 0.5), (t - t0) / 0.6, 1.5);
      if (op > 0.7) { [0, 1, 2].forEach((j) => bv(70 + j, FEM[j], `f${j}`, W(-0.5 + 0.36 * j, 0.06, 0.02 * j), { pose: "sit", arms: "up", eyes: "open", mouth: "smile", look: q(Math.sin(t * 4 + j), 6), tilt: 0.06 * Math.sin(t * 6 + j) }, 0.52, { blob: false })); bv(5, GERO, "g", W(0.56, 0.06, -0.06), { pose: "sit", eyes: "wide", mouth: "flat", arms: "chest" }, 0.54, { blob: false }); } flyers(3, 9, -20, 4, 8); break;
    }
    case 32: {
      const u = t - 64.5; box(W(0, 0, 0), 1.42, "", 0, 0, 1.3); veh("silk", "", W(1.6, 0, -2.2), 0.3, { s: 1.1 }); [[-1, 0.46, 0.5], [-1, 0.26, 0.9], [1, 0.42, 0.6]].forEach(([dx, v, dz], k) => { const w2 = Math.max(0, u - 0.12 * k), hop = w2 < 0.5 ? 0.35 * Math.sin((w2 / 0.5) * Math.PI) : 0; bv(70 + k, FEM[k], `f${k}`, W((k - 1) * 0.3 + dx * v * 1.6 * w2, Math.max(0, hop), 0.1 + dz * 1.5 * w2), { pose: "walk", ph: q((t * 2.4 + k * 0.3) % 1, 12), eyes: "happy", mouth: "smile" }, 0.62, { mirror: dx < 0 }); });
      bv(5, GERO, "g", W(0.1, 0.06, -0.06), { pose: "sit", eyes: "half", mouth: "flat", arms: "cross", look: q(Math.sin(t * 3) * 0.9, 6) }, 0.54, { blob: false }); flyers(-4, 7, -18, 4, 7, "#fdf8ee"); break;
    }
    case 33: { box(W(0, 0, 0), 0.44, "GERONIMO", 0, 0, 1.15); veh("silk", "", W(1.7, 0, -2.3), 0.3, { s: 1.1 }); bv(5, GERO, "g", W(0.02, 0.36, 0), { pose: "sit", eyes: t > 67.6 ? "half" : "open", mouth: "flat", look: q(Math.sin(t * 4.2), 8), lookY: -0.5, tilt: q(0.06 * Math.sin(t * 2.1), 40) }, 0.6, { blob: false }); break; }
    case 34: { box(W(0, 0, 0), 0.42, "GERONIMO", 0, 0, 1.15); veh("silk", "", W(1.7, 0, -2.3), 0.3, { s: 1.1 }); bv(5, GERO, "g", W(0.02, 0.26, 0), { pose: "sit", eyes: "half", mouth: "flat", look: q(0.9 * Math.sin(t * 2.4), 8), lookY: -0.3 }, 0.6, { blob: false }); card(out, "rob", 240, 190, robin, W(0.44, 0.93 + 0.02 * Math.abs(Math.sin(t * 7)), 0.32), 0.34, 0.27); [0, 1].forEach((k) => bv(70 + k, FEM[k], `f${k}`, W(-1.6 - 0.5 * (t - 68.2) * (k ? -1 : 1) - k * 0.9, 0, -3.2 - k), { pose: "walk", ph: q((t * 1.4 + k * 0.4) % 1, 12), eyes: "happy" }, 0.62, { mirror: !k })); break; }
    case 35: {
      const shut = glide01((t - T_CASE - 0.35) / 0.5), bl = lidAt(t, 5) > 0.4 ? 1 : 0, bl2 = t > 72.6 && t < 72.75 ? 1 : bl, op = lerp(0.42, 0.24, shut); box(W(0, 0, 0), op, "GERONIMO", 0, 0, 1.15); veh("silk", "", W(1.7, 0, -2.3), 0.3, { s: 1.1 });
      const lk = q(t < 70.6 ? 0.8 * Math.sin(t * 2.6) : t < 71.6 ? -0.9 : t < 72.4 ? 0.9 : 0, 4); card(out, "dk", 200, 200, (p) => p.ell(100, 100, 90, 90, "#1a1428", 0), W(0, 0.66 + lift(op, 1.15), -0.03), 0.52, 0.5 - 0.12 * shut); card(out, `ey${bl2}${lk}`, 400, 180, eyesDraw(bl2, lk), W(0, lerp(0.84, 0.78, shut) + lift(op, 1.15), 0.02), 0.42, 0.19);
      card(out, "moon", 400, 400, moonDraw, W(-46, 150, -330), 90, 90, { soft: true }); card(out, "stars", 1000, 700, starsDraw, W(0, 150, -340), 300, 210, { soft: true }); for (let k = 0; k < 12; k++) { const a = t * 0.5 + k * 1.9, gl = 0.5 + 0.5 * Math.sin(t * 2.2 + k * 2); if (gl > 0.15) card(out, "ffl", 64, 64, fly, W(-2.4 + 4.8 * hh(k, 6) + 0.4 * Math.sin(a), 0.5 + 1.7 * hh(k, 7) + 0.2 * Math.cos(a * 1.3), -2.4 + 3.6 * hh(k, 8)), 0.17 * gl, 0.17 * gl, { soft: true }); }
      bv(71, FEM[1], "f1", W(0.98, 0, -4.4), { pose: "back" }, 0.7); bv(72, FEM[2], "f2", W(1.48, 0, -4.6), { pose: "back", tilt: -0.14 }, 0.66); break;
    }
  }
  function hang(at: V3, k: number, sw: number) { box(at, 0.3, "", 0, sw); chute(at, k % 3 === 0 ? "o" : "w", 1, sw); if (cam.pos.distanceTo(tmp.set(...at)) < 45) { const g2 = k % 7 === 3; bv(k, g2 ? GERO : BVR[k % 3], g2 ? "g" : `b${k % 3}`, rotP(at, 0, 0, sw, 0, 0.42, 0), { pose: "sit", eyes: k % 2 ? "wide" : "open", mouth: k % 3 ? "smile" : "o", lookY: 0.6 }, 0.5, { roll: sw, blob: false }); } }
  return out;
};
modern();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
