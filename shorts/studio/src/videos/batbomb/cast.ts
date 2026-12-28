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
import { modern, BODY as KBODY, fistCard, puffDraw, staged, swap } from "../../restyle/kit";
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
const { Rm, at3, HZ, TX, TZ, SX, SZ, SKY } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#c98d62", "#e8b88e"];
const ADW: Outfit = { jacket: "#fbfcff", pants: "#5a6a84", boots: "#2a2230", hat: "hair", hair: "#a8a0a8", moustache: "#a8a0a8", buttons: "#9ab0c4", skin: SK[0], look: { specs: true, long: true, tie: "#3a5a8c" } } as Outfit;
const AD: Outfit = { jacket: "#c89a5c", pants: "#8a6a48", boots: "#4a3028", hat: "fedora", cap: "#b8864c", hair: "#a8a0a8", moustache: "#a8a0a8", buttons: "#fff0d0", skin: SK[0], look: { specs: true } } as Outfit;
const PRES: Outfit = { jacket: "#4a5470", pants: "#4a5470", boots: "#1a1620", hair: "#6a6474", buttons: "#e8e0d0", skin: "#f2cda6", hat: null, look: { hk: "part", tie: "#c2402e", hair: "#6a6474" } } as Outfit;
modern();
const GI = (v: number): Outfit => ({ jacket: ["#a89a64", "#9a9060", "#b0a470"][v % 3], pants: ["#8a7c50", "#80764c"][v % 2], boots: "#4a3028", hat: "cap", cap: ["#8a8c58", "#7c8050"][v % 2], hair: ["#5a3a28", "#2c2028", "#c89048", "#7a4a34"][v % 4], belt: "#6a4a34", buttons: "#f0d890", skin: SK[v % 4], look: { pockets: true, belt: "#6a4a34", hc: ["#7c8a4a", "#6c7a40"][v % 2], hb: "#c8b070" } } as Outfit);
const GEN: Outfit = { jacket: "#5c6a42", pants: "#5c6a42", boots: "#2a2230", hat: "cap", cap: "#4c5a38", hair: "#e8e4e4", moustache: "#e8e4e4", buttons: "#f0c040", sash: "#c8a040", skin: "#f0b890", build: "stout", look: { tie: "#3a3428", medals: true, badge: "#ffc81a", belt: "#5a3a28", scarf: undefined } } as Outfit;
const SCI: Outfit = { jacket: "#fbfcff", pants: "#4a4a60", boots: "#2a2230", hat: "hair", hair: "#6a3a28", buttons: "#9ab0c4", skin: SK[2], look: { specs: true, long: true, tie: "#8a5a34" } } as Outfit;
const LADY: Outfit = { jacket: "#fbfcff", pants: "#5a6a84", boots: "#2a2230", hat: "long", hair: "#c8783c", buttons: "#9ab0c4", skin: SK[3] };
const PAT: Outfit = { jacket: "#e8a040", pants: "#4a5a70", boots: "#2a2230", hat: "hair", hair: "#5a3424", buttons: "#fff6dc", skin: SK[1] };
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = puffDraw;
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a8d8f4", 7); };
const mark = (ch: string, c = "#ffd84a") => (p: Pen) => { const g = p.g; g.font = "bold 190px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 32; g.strokeText(ch, 110, 116); g.fillStyle = c; g.fillText(ch, 110, 116); };
const burst = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 4, 200, 200, 196); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,240,.7)"); gr.addColorStop(1, "rgba(255,255,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
// ---- the bats ----
/** eyes: 0 awake, 1 asleep, 2 determined, 3 shocked, 4 happy, 5 bored */
const FUR = "#7a5270", FURL = "#a87e90", WING = "#5a3a58", WINGL = "#7a5474";
const batEyes = (p: Pen, e: number, y = 0) => {
  for (const d of [-1, 1]) { const x = 250 + d * 32;
    if (e === 1) p.arc(x, y + 146, 19, 13, 10, 170, 8, INKC);
    else if (e === 4) p.arc(x, y + 156, 19, 17, 190, 350, 8, INKC);
    else { p.ell(x, y + 148, 25, e === 3 ? 31 : 27, "#fffef8", 6); p.ell(x + (e === 5 ? 9 : -d * 4), y + 150, e === 3 ? 7 : 12, e === 3 ? 8 : 14, INKC, 0); if (e === 5) p.poly([[x - 30, y + 116], [x + 30, y + 116], [x + 28, y + 146], [x - 28, y + 146]], FUR, 0); if (e === 5) p.stroke([[x - 27, y + 146], [x + 27, y + 146]], 7, INKC); }
    if (e === 2) p.stroke([[x - d * 26, y + 134], [x + d * 28, y + 114]], 12, INKC); }
};
const batHead = (p: Pen, e: number) => {
  for (const d of [-1, 1]) { p.poly([[250 + d * 14, 100], [250 + d * 74, 14], [250 + d * 82, 124]], FUR, 10); p.poly([[250 + d * 36, 92], [250 + d * 66, 46], [250 + d * 70, 108]], "#f0a8b0", 0); }
  p.ell(250, 148, 84, 76, FUR, 10); p.ell(250, 182, 40, 30, FURL, 0); batEyes(p, e); p.ell(250, 172, 13, 9, "#3a2030", 0);
  if (e === 3) p.ell(250, 200, 14, 16, "#7a2438", 6); else if (e === 1) p.ell(250, 196, 8, 7, "#7a2438", 4); else if (e === 5) p.stroke([[232, 200], [268, 200]], 7, INKC); else { p.arc(250, 184, 28, 18, 10, 170, 7, INKC); if (e !== 4) for (const d of [-1, 1]) p.poly([[250 + d * 19 - 6, 196], [250 + d * 19 + 6, 196], [250 + d * 19, 212]], "#ffffff", 3); else p.ell(250, 200, 20, 12, "#a83848", 5, 0, 180); }
};
/** the little fire bomb on its string: a cream capsule with a red band and a clock face */
const bombP = (p: Pen, x: number, y: number, s: number, k = 0) => { const g = p.g; g.save(); g.translate(x, y); g.scale(s, s); p.stroke([[0, -46], [0, -26]], 9, INKC); p.poly([[-56, -26], [56, -26], [68, -10], [68, 30], [56, 46], [-56, 46], [-68, 30], [-68, -10]], "#e0483c", 9); p.ell(0, 10, 30, 30, "#fffaf0", 7); const a = (k / 8) * 6.283 - 1.57; p.stroke([[0, 10], [20 * Math.cos(a), 10 + 20 * Math.sin(a)]], 6, INKC); g.restore(); };
const batFly = (ph: number, e: number, armed: boolean, k = 0) => (p: Pen) => {
  const w = Math.sin(ph * 6.283), Y = (x: number, y: number) => y - w * 0.42 * x; // wings pivot at the shoulders
  for (const d of [-1, 1]) { const X = (x: number) => 250 + d * x, W: P2[] = [[30, 196], [110, 120], [160, 96], [236, 130], [214, 176], [206, 226], [170, 206], [140, 214], [122, 256], [92, 232], [40, 262]].map(([x, y]) => [X(x), Y(x, y)] as P2); p.poly(W, WING, 11); p.poly([[44, 200], [112, 138], [152, 122], [134, 200], [116, 226], [88, 212], [50, 236]].map(([x, y]) => [X(x), Y(x, y)] as P2), WINGL, 0); for (const [x, y] of [[206, 220], [122, 248]]) p.stroke([[X(158), Y(158, 104)], [X(x), Y(x, y)]], 7, INKC); }
  if (armed) bombP(p, 250, 344, 0.86, k); p.ell(250, 236, 56, 66, FUR, 10); p.ell(250, 244, 32, 42, FURL, 0); for (const d of [-1, 1]) p.stroke([[250 + d * 20, 294], [250 + d * 24, 312]], 9, INKC); batHead(p, e);
};
/** hanging by its feet from the top edge of the card, wings folded; the face stays the right way up for reading */
const batHang = (e: number, armed: boolean, k = 0, salute = false, extra: "" | "scarf" | "cap" = "") => (p: Pen) => { const g = p.g; for (const d of [-1, 1]) p.stroke([[150 + d * 20, 4], [150 + d * 22, 60]], 12, INKC); p.ell(150, 128, 66, 88, FUR, 10);
  for (const d of [-1, 1]) { if (salute && d > 0) { p.poly([[196, 80], [268, 130], [286, 214], [236, 232], [226, 170], [190, 150]], WING, 10); continue; } p.poly([[150 + d * 10, 50], [150 + d * 74, 74], [150 + d * 92, 160], [150 + d * 60, 214], [150 + d * 26, 190], [150 + d * 6, 226]], WING, 10); p.stroke([[150 + d * 66, 86], [150 + d * 30, 184]], 6, WINGL); }
  if (armed) bombP(p, 150, 132, 0.62, k); g.save(); g.translate(150 - 250 * 0.86, 128); g.scale(0.86, 0.86); batHead(p, e); g.restore();
  if (extra === "cap") { p.poly([[78, 206], [150, 150], [222, 206]], "#4a7ac0", 10); p.poly([[74, 200], [226, 200], [226, 222], [74, 222]], "#fff6dc", 7); }
  if (extra === "scarf") p.poly([[88, 192], [212, 192], [206, 224], [94, 224]], "#d0343c", 8); };
/** four soot-black bats far off read as plain silhouettes */
const batFar = (ph: number, c: string) => (p: Pen) => { const w = Math.sin(ph * 6.283) * 34; p.poly([[10, 60 - w], [60, 40 - w * 0.4], [88, 58], [94, 40], [104, 52], [114, 40], [120, 58], [148, 40 - w * 0.4], [198, 60 - w], [168, 78 - w * 0.5], [140, 74], [118, 92], [90, 92], [68, 74], [40, 78 - w * 0.5]], c, 0); };
// ---- fire ----
const fire = (ph: number) => (p: Pen) => { const f = (s: number, c: string, o: number) => { const w = (k: number) => 26 * Math.sin(ph * 6.283 + k + o); p.g.fillStyle = c; const g = p.g; g.beginPath(); g.moveTo(200 - 130 * s, 380); g.quadraticCurveTo(200 - 170 * s + w(1), 260, 200 - 80 * s + w(2), 380 - 210 * s); g.quadraticCurveTo(200 - 40 * s, 380 - 170 * s, 200 + w(3), 380 - 350 * s); g.quadraticCurveTo(200 + 50 * s, 380 - 190 * s, 200 + 96 * s + w(4), 380 - 230 * s); g.quadraticCurveTo(200 + 170 * s + w(5), 260, 200 + 130 * s, 380); g.fill(); }; f(1.04, "#a82c24", 0); f(0.96, "#f0602c", 0); f(0.7, "#ffa63c", 1); f(0.42, "#fff0a0", 2); };
const blast = (k: number) => (p: Pen) => { const R = (r: number, c: string, o: number, s: number) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + s, d = r * (0.72 + 0.12 * Math.sin(i * 2.3 + s + k)); p.ell(300 + d * Math.cos(a), 300 + d * Math.sin(a) * 0.92, r * 0.5 + o, r * 0.5 + o, c, 0); } p.ell(300, 300, r * 0.86 + o, r * 0.86 + o, c, 0); }; R(190, INKC, 11, 0); R(190, "#e8502c", 0, 0); R(148, "#ff9a34", 0, 0.4); R(98, "#ffe27a", 0, 0.9); R(48, "#fffdf0", 0, 1.2); };
const zz = (p: Pen) => { p.stroke([[34, 34], [112, 34], [36, 112], [116, 112]], 34, INKC); p.stroke([[34, 34], [112, 34], [36, 112], [116, 112]], 17, "#ffffff"); };
// ---- props ----
const drill = (p: Pen) => { p.stroke([[60, 330], [60, 120]], 40, INKC); p.stroke([[60, 330], [60, 120]], 24, "#c4ccd8"); p.poly([[34, 60], [86, 60], [80, 128], [40, 128]], "#4a9ab4", 9); p.stroke([[60, 58], [60, 8]], 12, INKC); };
const thoughtB = (p: Pen) => { for (const [x, y, r] of [[130, 150, 96], [270, 116, 110], [400, 160, 92], [200, 220, 92], [330, 226, 90]] as const) p.ell(x, y, r + 10, r * 0.86 + 10, INKC, 0); for (const [x, y, r] of [[130, 150, 96], [270, 116, 110], [400, 160, 92], [200, 220, 92], [330, 226, 90]] as const) p.ell(x, y, r, r * 0.86, "#ffffff", 0); };
const dotB = (p: Pen) => p.ell(50, 50, 38, 36, "#ffffff", 9);
const radioW = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) p.arc(30, 100, 40 + i * 42, 40 + i * 42, -40, 40, 22, INKC); for (let i = 0; i < 3; i++) p.arc(30, 100, 40 + i * 42, 40 + i * 42, -40, 40, 10, i <= k ? "#ffd84a" : "#fff6dc"); };
const letterD = (p: Pen) => { p.poly([[12, 12], [308, 12], [308, 208], [12, 208]], "#fffaf0", 11); p.stroke([[16, 18], [160, 128], [304, 18]], 9, INKC); p.ell(160, 122, 26, 26, "#c2402e", 7); };
const wheelD = (p: Pen) => { p.stroke([[60, 150], [150, 250]], 26, INKC); p.stroke([[60, 150], [150, 250]], 12, "#5a4a58"); p.ell(60, 150, 34, 132, null as unknown as string, 0); const g = p.g; for (const [w, c] of [[34, INKC], [17, "#8a4a2c"]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(62, 150, 36, 120, 0.25, 0, 7); g.stroke(); } };
const cactusD = (k: number) => (p: Pen) => { const c = "#4f9a5c", d = "#3a7a4c"; const arm = (P: [number, number][], w: number) => { p.stroke(P, w + 20, INKC); p.stroke(P, w, c); }; arm([[150, 430], [150, 70]], 74); arm(k ? [[150, 300], [56, 290], [54, 190]] : [[150, 330], [60, 320], [58, 230]], 44); arm(k ? [[150, 250], [244, 240], [246, 130]] : [[150, 270], [240, 262], [242, 190]], 44); p.stroke([[150, 420], [150, 70]], 70, c); for (const x of [128, 150, 172]) p.stroke([[x, 90], [x, 410]], 6, d); p.ell(150, 34, 18, 16, "#ff7a9a", 8); };
const bagsD = (p: Pen) => { for (const [x, y] of [[80, 170], [200, 172], [320, 170], [440, 172], [140, 108], [262, 106], [382, 108], [200, 46], [322, 46]] as const) { p.ell(x, y, 66, 36, "#d8b070", 11); p.stroke([[x - 30, y + 4], [x + 28, y + 6]], 6, "#a87e48"); } };
const drumD = (p: Pen) => { p.poly([[16, 34], [184, 34], [184, 256], [16, 256]], "#c8452c", 11); for (const y of [104, 180]) p.stroke([[20, y], [180, y]], 9, "#7e2430"); p.ell(100, 34, 84, 18, "#e8705a", 10); p.poly([[64, 116], [136, 116], [136, 168], [64, 168]], "#ffe9b0", 7); };
const sheet = (n: number) => (p: Pen) => { p.poly([[12, 12], [288, 12], [288, 368], [12, 368]], "#fffaf0", 11); for (let i = 0; i < n; i++) p.stroke([[44, 60 + i * 36], [i % 3 === 2 ? 180 : 254, 60 + i * 36]], 8, "#6a6488"); };
const note = (p: Pen) => { const g = p.g; p.poly([[14, 14], [886, 14], [886, 626], [14, 626]], "#fff8e4", 16); g.fillStyle = "#3f6a9c"; label(p, "THE WHITE HOUSE", 450, 92, 58, "#3f6a9c", "serif", 760); g.fillRect(170, 136, 560, 6); for (const [s, y] of [["This man is", 252], ["not a nut.", 400]] as const) label(p, s, 450, y, 128, "#2c2844", "Georgia, serif", 760); p.stroke([[540, 488], [610, 470], [690, 482]], 13, "#c2402e"); p.stroke([[250, 474], [700, 462]], 13, "#c2402e"); };
const net = (p: Pen) => { p.stroke([[110, 560], [110, 200]], 26, INKC); p.stroke([[110, 560], [110, 200]], 13, "#c8904c"); p.poly([[24, 116], [196, 116], [180, 230], [120, 300], [66, 250]], "#f4f0e4", 9); for (const [a, b2] of [[[60, 120], [80, 262]], [[110, 120], [112, 290]], [[156, 120], [142, 270]], [[32, 170], [188, 170]], [[52, 222], [178, 222]]] as [P2, P2][]) p.stroke([a, b2], 5, "#a8a0b0"); p.ell(110, 110, 92, 30, null, 0); p.arc(110, 110, 90, 28, 0, 360, 15, INKC); p.arc(110, 110, 90, 28, 0, 360, 6, "#c8904c"); };
const moneyD = (p: Pen) => { for (let i = 0; i < 6; i++) { p.poly([[14 + (i % 2) * 8, 176 - i * 28], [286 + (i % 2) * 8, 176 - i * 28], [286 + (i % 2) * 8, 204 - i * 28], [14 + (i % 2) * 8, 204 - i * 28]], "#8ab87a", 8); p.poly([[128 + (i % 2) * 8, 176 - i * 28], [176 + (i % 2) * 8, 176 - i * 28], [176 + (i % 2) * 8, 204 - i * 28], [128 + (i % 2) * 8, 204 - i * 28]], "#fff0c4", 5); } };
const folder = (k: number) => (p: Pen) => { p.poly([[14, 60], [30, 20], [190, 20], [210, 60], [586, 60], [586, 420], [14, 420]], "#e8c078", 13); label(p, "PROJECT", 300, 140, 74, INKC, "sans-serif", 480); label(p, "X-RAY", 300, 232, 100, INKC, "sans-serif", 480); if (k) { p.g.save(); p.g.translate(300, 330); p.g.rotate(-0.09); p.g.strokeStyle = "#d8323a"; p.g.lineWidth = 11; p.g.strokeRect(-240, -50, 480, 100); label(p, "", 0, 0, 10); p.g.fillStyle = "#d8323a"; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.font = "bold 76px sans-serif"; p.g.fillText("CANCELLED", 0, 4); p.g.restore(); } };
const watch = (k: number) => (p: Pen) => { p.stroke([[80, 14], [80, 60]], 14, INKC); p.ell(80, 116, 62, 62, "#e8b84a", 11); p.ell(80, 116, 44, 44, "#fffaf0", 6); const a = k * 0.785; p.stroke([[80, 116], [80 + 32 * Math.sin(a), 116 - 32 * Math.cos(a)]], 7, INKC); p.stroke([[80, 116], [98, 126]], 8, INKC); };
/** chalk on the board: one fire against ten */
const chalk = (k: number) => (p: Pen) => { const g = p.g, W2 = "#fdfbf0"; const fl = (x: number, y: number, s: number) => { p.poly([[x - 20 * s, y], [x - 37 * s, y - 18 * s], [x - 36 * s, y - 50 * s], [x - 26 * s, y - 72 * s], [x - 16 * s, y - 54 * s], [x - 8 * s, y - 80 * s], [x + 6 * s, y - 112 * s], [x + 12 * s, y - 80 * s], [x + 22 * s, y - 60 * s], [x + 30 * s, y - 74 * s], [x + 38 * s, y - 44 * s], [x + 36 * s, y - 16 * s], [x + 20 * s, y]], "#ff8a3a", 6); p.poly([[x - 12 * s, y - 4 * s], [x - 20 * s, y - 24 * s], [x - 4 * s, y - 40 * s], [x + 3 * s, y - 62 * s], [x + 18 * s, y - 28 * s], [x + 12 * s, y - 4 * s]], "#ffe27a", 0); }; g.fillStyle = W2; label(p, "BOMBS", 270, 74, 78, W2, "sans-serif", 420); label(p, "BATS", 880, 74, 78, W2, "sans-serif", 420); p.stroke([[560, 30], [560, 560]], 9, W2); p.stroke([[240, 150], [300, 150], [300, 210], [270, 250], [240, 210], [240, 150]], 10, W2); p.stroke([[232, 132], [308, 132]], 10, W2); fl(270, 480, 1.5); g.save(); g.translate(776, 122); batFar(0.1, W2)(p); g.restore(); for (let i = 0; i < k; i++) fl(664 + (i % 5) * 108, 370 + Math.floor(i / 5) * 166, 1.0); };
const capD = (p: Pen) => { p.poly([[40, 70], [60, 20], [240, 20], [260, 70]], "#4c5a38", 11); p.ell(150, 34, 16, 16, "#f0c040", 6); p.poly([[30, 66], [270, 66], [296, 104], [150, 92], [4, 104]], "#2c2838", 10); };
const shadesD = (p: Pen) => { p.poly([[20, 24], [130, 24], [122, 78], [36, 78]], "#2c2838", 9); p.poly([[170, 24], [280, 24], [264, 78], [178, 78]], "#2c2838", 9); p.stroke([[126, 34], [174, 34]], 12, INKC); p.stroke([[44, 40], [70, 40]], 7, "#8a94b0"); p.stroke([[194, 40], [220, 40]], 7, "#8a94b0"); };
const flagD = (ph: number) => (p: Pen) => { const w = (x: number) => 9 * Math.sin(x * 0.028 - ph * 6.283); const N2 = 10, X = (i: number) => 14 + (i * 272) / N2; for (let k = 0; k < 7; k++) { const L: P2[] = []; for (let i = 0; i <= N2; i++) L.push([X(i), 22 + k * 22 + w(X(i))]); for (let i = N2; i >= 0; i--) L.push([X(i), 44.5 + k * 22 + w(X(i))]); p.poly(L, k % 2 ? "#fffaf0" : "#c8323a", 0); } const L: P2[] = []; for (let i = 0; i <= 4; i++) L.push([X(i), 22 + w(X(i))]); for (let i = 4; i >= 0; i--) L.push([X(i), 110 + w(X(i))]); p.poly(L, "#3a4a8a", 0); for (let i = 0; i < 12; i++) p.ell(X(0.6 + (i % 4) * 0.95), 36 + Math.floor(i / 4) * 26 + w(X(0.6 + (i % 4) * 0.95)), 5, 5, "#ffffff", 0); const O: P2[] = []; for (let i = 0; i <= N2; i++) O.push([X(i), 22 + w(X(i))]); for (let i = N2; i >= 0; i--) O.push([X(i), 176 + w(X(i))]); O.push(O[0]); p.stroke(O, 9, INKC); };
const suitcase = (p: Pen) => { p.stroke([[80, 34], [80, 10], [140, 10], [140, 34]], 12, INKC); p.poly([[14, 34], [206, 34], [206, 154], [14, 154]], "#c8743c", 11); for (const x of [58, 162]) p.stroke([[x, 36], [x, 152]], 13, "#8a4a28"); };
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



  /** Adams: the round glasses go on as a card, whatever he wears */
  /** things standing on the sand: cactus (0, 1), sandbags (2), fuel drum (3) */
  const yard = (L: readonly (readonly [number, number, number, number])[]) => { for (const [k, x, z, w] of L) { const [cw, ch, d] = k < 2 ? [300, 440, cactusD(k)] : k === 2 ? [520, 210, bagsD] : [200, 270, drumD]; const h = (w * ch) / cw; card(out, `yd${k}`, cw, ch, d as (p: Pen) => void, O3(x, h / 2 - 0.03, z), w, h, { yaw: 0 }); } };
  const adams = (o: Outfit, key: string, at: V3, fo: FrontOpts, ty = 0) => { P(3, o, key, at, fo); };
  const BF = (ph: number, e: number, ar: boolean, k = 0) => `bf${ph}${e}${ar}${k}`;
  /** one flying bat, w metres across the card */
  const bat = (at: V3, w: number, e: number, ar: boolean, sd = 0, rate = 3.2, rot = 0) => { const ph = PH(t + sd * 0.37, rate, 8); fx2(BF(ph, e, ar), 500, 400, batFly(ph, e, ar), at, w, { rot }); };
  const hang = (at: V3, w: number, e: number, ar: boolean, o: { k?: number; sal?: boolean; ex?: "" | "scarf" | "cap"; rot?: number; yaw?: number } = {}) => { const h = w * 1.4; fx2(`bh${e}${ar}${o.k ?? 0}${!!o.sal}${o.ex ?? ""}`, 300, 420, batHang(e, ar, o.k ?? 0, o.sal, o.ex), [at[0] + (h / 2) * Math.sin(o.rot ?? 0), at[1] - (h / 2) * Math.cos(o.rot ?? 0), at[2]], w, { rot: o.rot ?? 0, ...(o.yaw !== undefined ? { yaw: o.yaw } : {}) }); };
  const far = (at: V3, w: number, sd: number, c = "#4a2e4a") => { const ph = PH(t + sd * 0.41, 3.4, 6); fx2(`fr${ph}${c}`, 208, 130, batFar(ph, c), at, w); };
  /** fire at the foot point `at`, w wide, with its glow and a column of smoke */
  const fireAt = (at: V3, w: number, sd = 0, sm = true) => { const ph = PH(t + sd * 0.31, 2.4, 8); fx2(`fi${ph}`, 400, 400, fire(ph), [at[0], at[1] + w * 0.45, at[2]], w); if (sm) smoke(`f${sd}`, [at[0], at[1] + w * 0.9, at[2] - 0.3], 5, 2.2, w * 1.1, w * 2.0, w * 0.5, 0, "84,70,82", 0.75); };
  /** a blast at t0, r metres across at its biggest: a flash, the ball, debris, then black smoke */
  const boomAt = (at: V3, t0: number, r: number, sd = 0, fl = true) => { const u = t - t0; if (u < 0 || u > 2.6) return;
    const fa = q(clamp01(1 - (u - 0.05) / 0.24), 10); if (fl && fa > 0.02) fx2(`brst${fa}`, 400, 400, (p) => { p.g.save(); p.g.globalAlpha = fa; burst(p); p.g.restore(); }, at, r * 2.2, { soft: true });
    if (u < 0.62) { const k = q(u, 15), s2 = r * (0.35 + 0.65 * smooth(u / 0.18)) * (u > 0.4 ? 1 - (u - 0.4) / 0.24 : 1); if (s2 > 0.1) fx2(`bl${Math.floor(k * 8)}`, 600, 600, blast(Math.floor(k * 8)), [at[0], at[1] + 0.35 * r * u, at[2] + 0.55], s2, { rot: 0.5 * u }); }
    for (let k = 0; k < 9; k++) { const a = -0.3 + (k / 8) * 3.74, v = r * (1.2 + 0.7 * hh(k, sd + 3)), y = at[1] + v * Math.sin(a) * u - 5 * u * u; if (y > -0.2 && u < 1.6) fx2(`db${k % 3}`, 100, 100, (p) => p.poly([[14, 40], [80, 16], [90, 52], [30, 84]], ["#c87848", "#5a4650", "#e8b060"][k % 3], 9), [at[0] + v * Math.cos(a) * u * 0.8, y, at[2] + 0.6 + u], 0.09 * r, { rot: 7 * u + k }); }
    if (u > 0.25) for (let k = 0; k < 6; k++) { const v = u - 0.25 - k * 0.06, al = q(0.85 * clamp01(v * 5) * clamp01((2.35 - v) / 1.2), 10); if (al > 0.02) card(out, `bs${k}${al}`, 400, 300, smokeDraw(k + 1, al, "70,58,72"), [at[0] + r * (0.42 * Math.sin(k * 2.2) * (0.5 + v)), at[1] + r * (0.1 + 0.34 * k * 0.4 + 0.42 * v), at[2] - 0.2 - 0.1 * k], r * (0.5 + 0.35 * v), r * 0.4 * (0.9 + 0.6 * v), { soft: true }); } };
  const zs = (at: V3, w = 0.16, n = 3) => { for (let k = 0; k < n; k++) { const u = (((t * 0.7 + k / n) % 1) + 1) % 1; fx2("zz", 150, 150, zz, [at[0] + 0.5 * u * w * 4 + 0.03 * Math.sin(t * 4 + k), at[1] + w * 5 * u, at[2] + 0.02 * k], w * (0.45 + 0.75 * u) * Math.min(1, (1 - u) * 5, u * 8 + 0.1), { rot: 0.2 * Math.sin(t * 3 + k) }); } };
  /** bats streaming along a path fn(u, k): u 0..1 along it */
  const stream = (n: number, life: number, w: number, fn: (u: number, k: number) => V3, e = 0, ar = false, silh = false) => { for (let k = 0; k < n; k++) { const u = (((t / life + hh(k, 21)) % 1) + 1) % 1, at = fn(u, k); if (Math.hypot(at[0] - cam.pos.x, at[1] - cam.pos.y, at[2] - cam.pos.z) < 1.1) continue; const s2 = w * Math.min(1, u * 8); if (silh) far(at, s2, k); else bat(at, s2, e, ar, k, 3.2 + hh(k, 5), 0.25 * Math.sin(t * 3 + k)); } };
  const soot = (at: V3) => held("soot", 240, 200, (p) => { const g = p.g; g.fillStyle = "#8c6660"; for (const [x, y, a, b2] of [[42, 116, 24, 14], [196, 128, 28, 16], [118, 22, 26, 12]] as const) { g.beginPath(); g.ellipse(x, y, a, b2, 0.4, 0, 7); g.fill(); } }, at, 0, 1.47, 0.045, 0.42);
  const flagW = (at: V3, w: number) => { const ph = PH(t, 1.1, 10); fx2(`flg${ph}`, 300, 200, flagD(ph), at, w, { yaw: 0 }); };
  const smould = () => { smoke("sm1", O3(-3, 1.0, HZ - 1), 6, 3.4, 2.6, 6, 2.4, 0, "96,82,96", 0.7); smoke("sm2", O3(3.5, 0.8, HZ - 3), 6, 3.0, 2.2, 5.5, 2.2, 0, "96,82,96", 0.7); smoke("sm3", O3(TX, 2.2, TZ), 5, 3.2, 2.0, 5, 1.8, 0, "96,82,96", 0.7); };
  const S = (x: number, y: number, z: number) => Rm(0, x, y, z), D = (x: number, y: number, z: number) => Rm(1, x, y, z), W2 = (x: number, y: number, z: number) => Rm(2, x, y, z), L = (x: number, y: number, z: number) => Rm(3, x, y, z), AT = (x: number, y: number, z: number) => Rm(4, x, y, z), AO = (x: number, y: number, z: number) => Rm(5, x, y, z), H6 = (x: number, y: number, z: number) => Rm(6, x, y, z);
  const bomber = (at: V3, yaw: number, roll = 0) => { veh("plane", "", at, yaw, { roll }); for (const s2 of [-1, 1]) { const c = Math.cos(yaw), n = Math.sin(yaw), px = s2 * 2.45, pz = 2.85; veh("prop", "", [at[0] + px * c + pz * n, at[1] - 0.12 - px * Math.sin(roll) * 0, at[2] - px * n + pz * c], yaw, { roll: t * 40 }); } };

  switch (id) {
    case 1: { // hook: the base burns, the bats come at the lens
      yard([[0, -3.4, -5.2, 0.9], [2, 2.6, -5.6, 1.7], [3, 3.9, -6.6, 0.62]]); fireAt(O3(-3.6, 0, HZ + 0.6), 6.5, 1); fireAt(O3(3.4, 0, HZ + 0.5), 5.6, 2); fireAt(O3(-0.6, 5.6, HZ + 0.3), 3.6, 3); fireAt(O3(TX + 0.8, 5.9, TZ + 2.4), 3.2, 4); fireAt(O3(9.6, 0, -17), 3.0, 5); boomAt(O3(0, 4.2, HZ + 1.4), 0.5, 10, 1); boomAt(O3(TX + 0.5, 6.5, TZ + 2.6), 1.65, 7, 2);
      walker(1, GI(1), "gi1", O3(-4.2 + 1.9 * t, 0, -7.6), 1, 0.15, "shock", 3.0); walker(2, GI(2), "gi2", O3(4.4 - 1.7 * t, 0, -9.4), -1, 0.1, "shock", 3.0); walker(4, GI(4), "gi4", O3(-1.4 + 0.3 * t, 0, -11 + 2.0 * t), 0.15, 1, "shock", 2.8, { gl: [-0.42 - 0.08 * Math.sin(t * 13), 1.95 + 0.1 * Math.sin(t * 11)], gr: [0.42 + 0.08 * Math.sin(t * 12), 1.95 + 0.1 * Math.cos(t * 11)], over: false }); { const b2 = O3(0.35 + 0.2 * Math.sin(t * 9), 0.35, -9.5 + 2.2 * t); void b2; }
      stream(12, 1.7, 0.95, (u, k) => O3((hh(k, 31) - 0.5) * 9 + 3 * u * (hh(k, 33) - 0.5), 1.9 + 4.2 * hh(k, 32) + 0.7 * u, -21 + 21.5 * u), 2, true); break;
    }
    case 2: { // an American bat
      fx2("pole", 1200, 60, (p) => { p.stroke([[10, 30], [1190, 30]], 40, INKC); p.stroke([[10, 30], [1190, 30]], 24, "#a8744c"); }, O3(0, 2.13, -2.92), 4.2, { yaw: 0 });
      const sal = t > TT.T_AMER - 0.1, k = Math.floor(t * 4) % 8, sw = 0.05 * Math.sin(t * 3); hang(O3(0, 2.13, -2.88), 0.62, sal ? 2 : 0, true, { k, sal, rot: sw }); hang(O3(-0.72, 2.13, -2.9), 0.44, 4, true, { k, rot: 0.06 * Math.sin(t * 3 + 2) }); hang(O3(0.74, 2.13, -2.9), 0.44, 4, true, { k, rot: 0.06 * Math.sin(t * 3 + 4) }); flagW(O3(0, 1.5, -4.3), 1.25); fx2("fpo", 60, 940, (p) => { p.stroke([[30, 20], [30, 910]], 40, INKC); p.stroke([[30, 20], [30, 910]], 20, "#f4ecd8"); p.ell(30, 914, 24, 12, "#6a4a34", 9); p.ell(30, 20, 18, 18, "#ffc81a", 7); }, O3(-0.58, 1.1, -4.25), 0.14); far(O3(-2, 4.5, -14), 0.8, 1); far(O3(2.4, 5.2, -16), 0.8, 2); fireAt(O3(4.6, 0, HZ + 1), 5, 1); fireAt(O3(-4.4, 0, HZ + 1), 5, 2); break;
    }
    case 3: { // the dentist
      veh("dchair", "", S(-0.55, 0, -2.15)); P(9, PAT, "pat", S(-0.55, 0.02, -2.3), { mode: "sit", expr: ex<Expr>(t, [0, "nervous"], [TT.T_DENT, "shock"]), headTilt: q(4 * Math.sin(t * 6), 4) } as FrontOpts); { const at = S(0.42, 0, -2.5); adams(ADW, "adw", at, stand(ex<Expr>(t, [0, "smile"], [TT.T_DENT - 0.1, "grin"]), { wave: 0.62, headTilt: 0 })); tool("drl", 120, 340, drill, at, 0.15, 0.1 * Math.sin(t * 34) * 0.4, 60, 250); } { const u = clamp01((t - TT.T_DENT + 0.1) / 0.2); if (u > 0) { fx2("dtb", 100, 100, dotB, S(0.62, 1.92, -2.35), 0.1); fx2("thb", 530, 340, thoughtB, S(0.5, 2.36, -2.4), 0.8 * pop(t, TT.T_DENT - 0.1)); if (u >= 1) bat(S(0.5, 2.38, -2.34), 0.48, 4, false, 1); } } sweat(S(-0.55, -0.25, -2.3), 2); break;
    }
    case 4: { // the cave mouth at dusk
      yard([[1, -3.7, -8.5, 1.1], [0, 4.4, -13, 1.3], [0, -5.6, -14, 1.3]]); stream(64, 3.4, 0.62, (u, k) => { const a = u * 6 + hh(k, 41) * 6.283, r = 0.8 + 2.2 * u + 1.2 * hh(k, 42); return O3(r * Math.cos(a) * 1.3 + 5 * u * u, 1.6 + 9.5 * u ** 1.3 + 1.2 * hh(k, 43), -22 + 13 * u + r * Math.sin(a) * 0.6); }, 0, false, true); stream(7, 3.0, 0.8, (u, k) => O3((hh(k, 51) - 0.5) * 6 + 2 * u, 2.4 + 5 * u + 1.4 * hh(k, 52), -20 + 16 * u), 4); { const at = O3(0.75, 0, -7.2); adams(AD, "ad", at, stand(ex<Expr>(t, [0, "grin"], [9.6, "laugh"]), { wave: q(0.72 + 0.2 * Math.sin(t * 6), 6), headTilt: 0 })); } P(12, PAT, "tou", O3(3.0, 0, -12), stand("shock", { prop: "photo" })); break;
    }
    case 5: { // the car radio
      veh("tourer", "", O3(40, 0.01 * Math.sin(t * 30), -3.5)); { const at = O3(39.9, 0.12, -3.75); adams(AD, "ad", at, stand(ex<Expr>(t, [0, "whistle"], [TT.T_PEARL - 0.1, "shock"]), { headTilt: t < TT.T_PEARL ? q(5 * Math.sin(t * 5), 4) : 0, gr: [0.5, 0.98 + 0.02 * Math.sin(t * 9)] })); held("whl", 200, 300, wheelD, at, 0.53, 0.9, 0.08, 0.36); } { const k = Math.floor(t * 6) % 4; fx2("rad", 220, 160, (p) => { p.poly([[14, 20], [206, 20], [206, 146], [14, 146]], "#8a5234", 11); p.ell(76, 84, 42, 42, "#fff0c4", 8); for (const y of [66, 84, 102]) p.stroke([[50, y], [102, y]], 6, INKC); p.ell(164, 66, 17, 17, "#ffd84a", 6); p.ell(164, 112, 13, 13, "#fffaf0", 6); }, O3(40.78, 1.32, -3.3), 0.36); fx2(`rw${k}`, 200, 200, radioW(k), O3(41.12, 1.46, -3.28), 0.34, { rot: 0.35 }); } break;
    }
    case 6: { // a thought
      const at = O3(39.9, 0.12, -3.75); veh("tourer", "", O3(40, 0, -3.5)); adams(AD, "ad", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_THOUGHT - 0.15, "grin"]), { gr: [0.5, 0.98 + 0.02 * Math.sin(t * 5)] })); held("whl", 200, 300, wheelD, at, 0.53, 0.9, 0.08, 0.36); { const k = pop(t, 13.35); if (k > 0.05) { fx2("dtb", 100, 100, dotB, O3(40.2, 2.06, -3.5), 0.1); fx2("dtb", 100, 100, dotB, O3(40.27, 2.2, -3.48), 0.14); fx2("thb", 530, 340, thoughtB, O3(40.1, 2.56, -3.55), 1.0 * k); if (t > 13.5) bat(O3(40.0, 2.58, -3.45), 0.5, 2, t > TT.T_THOUGHT - 0.05, 1); if (t > TT.T_THOUGHT) fx2(`fi${PH(t, 2.4, 8)}`, 400, 400, fire(PH(t, 2.4, 8)), O3(40.38, 2.58, -3.44), 0.24); } } break;
    }
    case 7: { // one bat, one tiny bomb
      const y = 9.12 + 0.06 * Math.sin(t * 8), arm = t > TT.T_TINY - 0.1, ph = PH(t, 2.6, 8), k = Math.floor(t * 4) % 8; fx2(BF(ph, arm ? 2 : 0, arm, k), 500, 400, batFly(ph, arm ? 2 : 0, arm, k), O3(0, y, -2.6), 1.3); if (!arm) { const u = clamp01((t - 15.1) / 0.6); fx2("bmb", 160, 120, (p) => bombP(p, 80, 60, 1), O3(lerp(1.4, 0, u), y - lerp(1.3, 0.47, u), -2.55), 0.39, { rot: 0.5 * (1 - u) }); } else if (t < TT.T_TINY + 0.12) fx2("brst", 400, 400, burst, O3(0, y - 0.42, -2.5), 0.9, { soft: true }); for (let j = 0; j < 8; j++) bat(O3(-5 + 1.45 * j, 8 + 2.4 * hh(j, 3) + 0.2 * Math.sin(t * 4 + j), -7 - 4 * hh(j, 4)), 0.8, 2, true, j + 3); break;
    }
    case 8: { // a thousand of them
      const v = t - 16.83, y = 38.2 - 1.6 * v; veh("chute", "", O3(0, y + 1.3, -6), 0.4, { s: 0.75, roll: 0.05 * Math.sin(t * 3) }); veh("bomb", "", O3(0, y, -6), t * 0.8, { s: 1.25, roll: 0.05 * Math.sin(t * 3) }); for (let k = 0; k < 44; k++) { const t0 = 16.85 + 0.028 * k, u = t - t0; if (u < 0) continue; const a = hh(k, 61) * 6.283, r = 6.5 * (1 - Math.exp(-u * 1.7)) * (0.5 + 0.7 * hh(k, 62)); const at = O3(r * Math.cos(a), y - 0.2 - 1.6 * u - 2.6 * hh(k, 63) * u, -6 + r * Math.sin(a) * 0.9); if (Math.hypot(at[0] - cam.pos.x, at[1] - cam.pos.y, at[2] - cam.pos.z) > 2.2) bat(at, 0.8 * Math.min(1, u * 6), 2, true, k); } break;
    }
    case 9: { // under the eaves
      for (let k = 0; k < 7; k++) { const t0 = 18.4 + 0.15 * k, x = -2.0 + 0.62 * ((k * 3) % 7), u = clamp01((t - t0) / 0.75), z = -8.5; if (u >= 1) hang(O3(x, 2.33, z), 0.44, k % 2 ? 4 : 1, true, { rot: 0.18 * Math.exp(-(t - t0 - 0.75) * 4) * Math.sin(t * 14) + 0.03 * Math.sin(t * 2 + k) }); else if (u > 0) bat(O3(x + (1 - u) * (k % 2 ? 2.6 : -2.2), 2.05 + 2.2 * (1 - u) * (1 - u) + 0.1 * Math.sin(t * 12), z + 4.0 * (1 - u)), 0.62, 2, true, k); } stream(9, 1.6, 0.7, (u, k) => O3((hh(k, 71) - 0.5) * 12 * (1 - 0.4 * u), 7.5 - 3.8 * u + hh(k, 72), -6 - 9 * u), 2, true); break;
    }
    case 10: { // tick, tick, tick
      const n = TT.T_TICK.filter((x) => t >= x - 0.05).length; for (const [k, x] of [[0, -0.52], [1, 0.0], [2, 0.52]] as const) { const lit = n > k, tt = TT.T_TICK[k], j = lit ? 0.14 * Math.exp(-(t - tt) * 7) * Math.sin((t - tt) * 40) : 0.02 * Math.sin(t * 2 + k); hang(AT(x, 2.0, -1.86), 0.44, lit ? (n === 3 && t > 21.6 ? 4 : 0) : 1, true, { k: (n * 2 + k) % 8, rot: j }); } glowAt(AT(0, 1.6, -2.2), 2.6 + 0.2 * Math.sin(t * 9)); motes(12, AT(0, 1.6, -1.4)[0], 1.6, AT(0, 0, -1.4)[2], 2.6); break;
    }
    case 11: { // the letter
      const at = D(0.05, 0, -2.85), u = smooth((t - 23.3) / 0.4); adams(AD, "ad", at, stand(ex<Expr>(t, [0, "stern"], [23.2, "grin"]), { ...(u < 0.5 ? { gr: [0.5, 1.02 + 0.012 * Math.sin(t * 16)] as [number, number], over: false } : { wave: 0.65 }), headTilt: 0 })); if (u < 0.5) { fx2(`sht${Math.max(1, Math.min(8, 1 + Math.floor((t - 22.3) * 7)))}`, 300, 380, sheet(Math.max(1, Math.min(8, 1 + Math.floor((t - 22.3) * 7)))), D(0.28, 1.13, -1.9), 0.4, { rot: -0.12 }); { const w = (t - 22.3) * 7, n = Math.max(0, Math.min(7, Math.floor(w))), k = n < 7 ? ((w % 1) + 1) % 1 : 0.9, tx = 0.13 + 0.24 * k + 0.02 * n * 0.12, ty = 1.383 - ((60 + 36 * n) / 380) * 0.507 + 0.02 * (0.5 - k);
        fx2("pncl", 200, 200, (p) => { p.poly([[8, 192], [30, 140], [60, 170]], "#ffe9c8", 9); p.stroke([[46, 154], [168, 32]], 46, INKC); p.stroke([[46, 154], [168, 32]], 24, "#ffc22e"); p.stroke([[158, 42], [176, 24]], 24, "#e8574a"); p.ell(12, 188, 7, 7, INKC, 0); }, D(tx + 0.1, ty + 0.1, -1.86), 0.2); fx2("flet", 120, 120, fistCard(1), D(tx + 0.085, ty + 0.07, -1.84), 0.15); } } else tool("ltr", 320, 220, letterD, at, 0.42, 0.1 * Math.sin(t * 6), 60, 190, 0.44, 0.98); fx2("lmp", 200, 240, (p) => { p.stroke([[100, 220], [100, 110]], 18, INKC); p.ell(100, 224, 46, 12, "#c8a050", 8); p.poly([[60, 30], [140, 30], [180, 120], [20, 120]], "#4a8a6a", 11); }, D(-0.95, 1.2, -2.0), 0.5); glowAt(D(-0.95, 1.25, -1.9), 1.8); break;
    }
    case 12: { // the president
      const at = W2(0, -0.06, -2.85); P(5, PRES, "pre", at, stand(ex<Expr>(t, [0, "neutral"], [24.6, "shock"], [25.3, "grin"]), { gl: [0.16, 0.98], gr: [0.52, 1.0], headTilt: 0 })); held("sh2", 300, 380, sheet(7), at, 0.34, 1.12, 0.2, 0.36, { rot: 0.08 + 0.05 * Math.sin(t * 5) }); held("bow", 160, 80, (p) => { p.poly([[10, 10], [80, 40], [10, 70]], "#c2402e", 8); p.poly([[150, 10], [80, 40], [150, 70]], "#c2402e", 8); p.ell(80, 40, 13, 13, "#8a2430", 6); }, at, 0, 1.12, 0.06, 0.24); { const u = glide01((t - 25.3) / 0.7); P(6, GI(1), "aid", W2(lerp(2.3, 1.15, u), 0, -2.0), stand("smile", { prop: "salute" })); } { const ph = PH(t, 0.5, 10); for (const s2 of [-1, 1]) fx2(`flg${ph}`, 300, 200, flagD(ph), W2(s2 * 1.86, 2.35, -3.2), 0.7, { yaw: 0 }); } break;
    }
    case 13: { // the note
      const u = clamp01((t - 26.1) / 0.3), at = W2(0, 1.5 + 0.01 * Math.sin(t * 3), -1.5); fx2("nte", 900, 640, note, at, 0.6 * lerp(1.12, 1, u), { rot: -0.03 + 0.012 * Math.sin(t * 2) }); for (const s2 of [-1, 1]) fx2(`thm${s2}`, 120, 120, fistCard(s2), W2(0.29 * s2, 1.36, -1.45), 0.15, { rot: 0.2 * s2 }); break;
    }
    case 14: { // catching bats
      yard([[1, -3.2, -12.5, 1.1]]); stream(34, 2.6, 0.62, (u, k) => { const a = u * 5 + hh(k, 41) * 6.283, r = 0.7 + 1.8 * u; return O3(r * Math.cos(a) * 1.4 + (hh(k, 44) - 0.5) * 3, 2.0 + 6.0 * u + 1.2 * hh(k, 43), -22 + 11 * u); }, 0, false, true); for (const [v, x, z, r] of [[1, -0.95, -10.6, 0], [2, 0.8, -11.2, 1.7], [5, -2.15, -13.6, 3.1], [3, 2.2, -14, 4.2]] as const) { const at = O3(x + 0.18 * Math.sin(t * 3 + r), 0.1 * Math.abs(Math.sin(t * 5 + r)), z), a = 0.5 * Math.sin(t * 5 + r); P(20 + v, GI(v), `gi${v}`, at, stand(v % 2 ? "grin" : "shock", { wave: 0.85, headTilt: q(5 * Math.sin(t * 4 + r), 4) })); tool("net", 220, 580, net, at, 0.52, a, 110, 480, 0.4, 1.36); bat([at[0] + 0.55 - 1.3 * Math.sin(a * 0.9 + 0.2), at[1] + 2.5 + 0.12 * Math.sin(t * 9 + r), at[2] + 0.2], 0.46, 3, false, v); } break;
    }
    case 15: { // the fridge
      const op = 1.9 * glide01((t - TT.T_FRIDGE + 1.1) / 0.45); veh("fdoor", "", L(-1.22, 0.02, -2.92), -op); veh("fdoor", "", L(1.22, 0.02, -2.92), Math.PI + op); if (op > 0.05) { for (const [r, y] of [[0, 2.33], [1, 1.61]] as const) for (let k = 0; k < 6; k++) hang(L(-0.88 + 0.35 * k, y, -3.3), 0.32, k === 2 && r === 0 ? 5 : 1, false, { rot: 0.03 * Math.sin(t * 2 + k), ex: k === 4 && r === 1 ? "scarf" : k === 1 && r === 0 ? "cap" : "", yaw: 0 }); fx2("eggs", 300, 160, (p) => { for (let i = 0; i < 4; i++) p.ell(50 + i * 66, 66, 30, 40, "#fff4e4", 8); p.poly([[14, 80], [286, 80], [270, 146], [30, 146]], "#a8b4c8", 10); }, L(-0.55, 0.42, -3.15), 0.62, { yaw: 0 }); fx2("mlk", 120, 240, (p) => { p.poly([[40, 20], [80, 20], [84, 70], [108, 110], [108, 226], [12, 226], [12, 110], [36, 70]], "#ffffff", 10); p.poly([[36, 10], [84, 10], [84, 34], [36, 34]], "#c2402e", 7); label(p, "MILK", 60, 160, 40, "#3f6a9c", "sans-serif", 84); }, L(0.45, 0.5, -3.15), 0.26, { yaw: 0 }); smoke("cold", L(-0.2, 0.35, -2.7), 5, 1.8, 0.7, -0.1, 0.5, 0.7, "232,246,255", 0.18); }
      P(6, LADY, "lad", L(1.22, 0, -1.8), stand(ex<Expr>(t, [0, "smile"], [TT.T_FRIDGE, "grin"]), { wave: q(0.4 + 0.1 * Math.sin(t * 5), 6), headTilt: q(4 * Math.sin(t * 2.5), 4) })); P(21, GI(1), "gi1", L(-1.22, 0, -1.8), stand("smile", { prop: "hold", headTilt: q(4 * Math.sin(t * 3), 4) })); held("crt", 300, 200, (p) => { p.poly([[12, 40], [288, 40], [288, 188], [12, 188]], "#c8904c", 11); for (const y of [90, 140]) p.stroke([[16, y], [284, y]], 7, "#7e4e2a"); label(p, "BATS", 150, 116, 70, INKC, "sans-serif", 240); }, L(-1.22, 0, -1.8), 0, 0.86, 0.14, 0.58); break;
    }
    case 16: { // too well
      for (let k = 0; k < 5; k++) { const br = 1 + 0.03 * Math.sin(t * 2.4 + k); hang(L(-0.72 + 0.36 * k, 1.61, -3.25), 0.38 * br, 1, false, { rot: 0.04 * Math.sin(t * 1.6 + k), ex: k === 2 ? "cap" : k === 4 ? "scarf" : "", yaw: 0 }); } for (const x of [-0.36, 0.36]) zs(L(x, 1.3, -3.0), 0.1, 3); smoke("cold", L(-0.3, 0.95, -2.9), 4, 1.8, 0.5, 0.1, 0.6, 0.2, "232,246,255", 0.14); for (let k = 0; k < 7; k++) fx2("ici", 60, 160, (p) => p.poly([[8, 6], [52, 6], [30, 150]], "#d4f0ff", 7), L(-0.95 + 0.31 * k, 1.57, -3.06), 0.07 + 0.02 * (k % 2), { yaw: 0 }); break;
    }
    case 17: { // out of the plane
      const x = -2.5 + 2.6 * (t - 34.75); bomber(O3(x, SKY + 1.2 + 0.05 * Math.sin(t * 5), -8), Math.PI / 2 - 0.25, 0.04 * Math.sin(t * 2)); for (let k = 0; k < 14; k++) { const t0 = 34.8 + 0.08 * k, u = t - t0; if (u < 0) continue; fx2(`bh1false0false${""}`, 300, 420, batHang(1, false), O3(-2.5 + 2.6 * (t0 - 34.75) - 0.3 + (hh(k, 5) - 0.5) * 1.6 * u, SKY + 0.2 - 1.2 * u - 2.6 * u * u, -7.2 + 1.6 * hh(k, 6) * u), 0.8, { rot: 3.2 * u + k * 1.3 }); } break;
    }
    case 18: { // still asleep
      const y = SKY - 20 - 2.8 * (t - 36.1) / 1.6, r = 0.35 * Math.sin(t * 2.2); fx2(`bh1${false}0${false}cap`, 300, 420, batHang(1, false, 0, false, "cap"), O3(0.05 * Math.sin(t * 5), y, 0), 1.0, { rot: r }); zs(O3(0.28, y - 0.35, 0.2), 0.17, 3); for (let k = 0; k < 9; k++) { const yy = SKY - 27 + (((k * 1.9 + 9 * t) % 15) + 15) % 15; card(out, "spd", 20, 400, (p) => p.stroke([[10, 10], [10, 390]], 9, "rgba(255,255,255,.85)"), O3((hh(k, 8) - 0.5) * 6, yy, -1.5 - 2 * hh(k, 9)), 0.045, 1.1, { soft: true }); } for (let k = 0; k < 6; k++) fx2("bh1false0false", 300, 420, batHang(1, false), O3((k % 2 ? 1 : -1) * (1.3 + 0.7 * hh(k, 3)), y + 1.7 - 0.8 * k + 0.2 * Math.sin(t * 3 + k), -2.2 - hh(k, 4) * 2), 0.6, { rot: 2.4 * t + k }); break;
    }
    case 19: { // a new airfield
      yard([[1, 3.4, -1.6, 1.0], [2, -4.2, -6.2, 1.8], [3, 4.6, -7.4, 0.6]]); flagW(O3(6.6, 6.0, -15.9), 2.2); veh("jeep", "", O3(-5.5 + 2.6 * (t - 37.7), 0.015 * Math.sin(t * 24), -11)); P(21, GI(2), "gi2", O3(-5.4 + 2.6 * (t - 37.7), 0.2, -11.1), stand("grin", { wave: q(0.5 + 0.2 * Math.sin(t * 7), 6) })); P(22, GI(1), "gi1", O3(-1.4, 0, 0.9), stand("smile", { prop: "salute" })); walker(23, GI(4), "gi4", O3(3.4 - 0.7 * (t - 37.7), 0, -4.4), -1, 0, "whistle", 1.6); { const x = -16 + 5.5 * (t - 37.7); bomber(O3(x, 14, -52), Math.PI / 2); } flyers(4, 14, -34, 3, 8); dust("jp", O3(-6.6 + 2.6 * (t - 37.7), 0, -11), 38.0, 1.2, 1.2); break;
    }
    case 20: { // the door
      const op = 1.75 * glide01((t - TT.T_DOOR + 0.35) / 0.55); veh("door", "", O3(SX - 0.6, 0.02, SZ + 0.06), -op); walker(1, GI(1), "gi1", O3(SX + 1.05 + 0.5 * (t - 39.5), 0, -8.4 + 0.35 * (t - 39.5)), 0.9, 0.5, "whistle", 1.7); if (op > 0.5) for (const [k, x, y] of [[0, -0.22, 1.35], [1, 0.2, 1.75], [2, 0.12, 0.95]] as const) if (t > TT.T_DOOR + 0.2 + 0.17 * k) fx2("eyes", 160, 80, (p) => { for (const d of [-1, 1]) { p.ell(80 + d * 34, 40, 24, 28, "#ffe890", 0); p.ell(80 + d * 30, 42, 9, 13, INKC, 0); } }, O3(SX + x, y, SZ - 1.0), 0.26); veh("crate", "", O3(SX - 2.2, 0, -8.8), 0.2); break;
    }
    case 21: { // out
      veh("door", "", O3(SX - 0.6, 0.02, SZ + 0.06), -1.9); for (let k = 0; k < 26; k++) { const t0 = 42.05 + 0.045 * k, u = (t - t0) / 0.75; if (u < 0 || u > 1) continue; const at = O3(SX + (hh(k, 81) - 0.5) * (0.7 + 6 * u), 1.3 + (hh(k, 82) - 0.3) * (0.7 + 3.4 * u), SZ - 1 + 4.6 * u); bat(at, 0.62, 2, true, k); } break;
    }
    case 22: { // armed
      const y = 1.86 + 0.05 * Math.sin(t * 9), ph = PH(t, 3.0, 8), e = t > TT.T_ARMED - 0.05 ? 2 : 3, k = Math.floor(t * 4) % 8; fx2(BF(ph, e, true, k), 500, 400, batFly(ph, e, true, k), O3(SX, y, -8), 1.6); for (let j = 0; j < 7; j++) bat(O3(SX - 3.2 + 1.05 * j, 1.5 + 2.0 * hh(j, 13) + 0.15 * Math.sin(t * 5 + j), -11.5 - 2 * hh(j, 14)), 0.7, 2, true, j + 2); break;
    }
    case 23: { // over the field, the crew after them
      yard([[2, -4.4, -14, 1.9], [3, 4.6, -14.6, 0.62], [3, 5.3, -14.9, 0.62]]); stream(22, 2.2, 0.78, (u, k) => O3((hh(k, 91) - 0.5) * 9 * (1 - 0.6 * u), 2.3 + 2.4 * hh(k, 92) + 0.8 * Math.sin(u * 6 + k), -7 - 17.5 * u), 2, true); { const v = t - 45.1; for (const [n2, x, z, r] of [[1, -1.9, -9.8, 0], [2, 1.0, -10.8, 1.6], [4, 2.9, -12.6, 3]] as const) { const at = O3(x + 0.7 * v, 0, z - 0.4 * v), a = 0.45 * Math.sin(t * 7 + r); P(20 + n2, GI(n2), `gi${n2}`, at, { mode: "stroll", phase: run2(n2, 2.6), expr: "shock", wave: 0.85 } as FrontOpts); tool("net", 220, 580, net, at, 0.5, a, 110, 480, 0.4, 1.36); } } break;
    }
    case 24: { // the roof
      for (let k = 0; k < 9; k++) { const t0 = 47.45 + 0.13 * ((k * 4) % 9), x = -1.2 + 0.3 * k, u = clamp01((t - t0) / 0.5), e = t > TT.T_ROOF + 0.1 ? 4 : 1; if (u >= 1) hang(H6(x, 2.92, -1.78), 0.36, k % 3 === 1 ? 4 : e, true, { k: Math.floor(t * 4 + k) % 8, rot: 0.2 * Math.exp(-(t - t0 - 0.5) * 5) * Math.sin(t * 16) + 0.03 * Math.sin(t * 2 + k) }); else if (u > 0) bat(H6(x + (1 - u) * (k % 2 ? 1.6 : -1.6), 2.6 - 1.6 * (1 - u), -1.7 + 1.0 * (1 - u)), 0.5, 2, true, k); } glowAt(H6(0, 2.3, -2.6), 3.4); motes(12, H6(0, 2.2, -1)[0], 2.2, H6(0, 0, -1)[2], 3.4); break;
    }
    case 25: { // the hangar
      yard([[2, -4.6, -13, 1.9], [0, 5.2, -12, 1.1]]); const T0 = TT.T_HANG; boomAt(O3(0, 3.4, HZ + 1.6), T0, 15, 1); boomAt(O3(-4.4, 2.6, HZ + 2.2), T0 + 0.22, 8, 2, false); if (t > T0 + 0.2) { fireAt(O3(-3.6, 0, HZ + 1), 6, 1); fireAt(O3(3.6, 0, HZ + 1), 5.4, 2); } else for (const x of [-2, 0.4, 2.4]) fx2(`fi${PH(t + x, 2.4, 8)}`, 400, 400, fire(PH(t + x, 2.4, 8)), O3(x, 6.6 - 0.12 * x * x, HZ - 0.4), 1.4 * clamp01((t - 49.9) * 4)); walker(1, GI(1), "gi1", O3(-0.6 + 0.3 * (t - 50), 0, -13 + 3.2 * (t - 50)), 0.1, 1, "shock", 3.0, { gl: [-0.3, 1.72 + 0.03 * Math.sin(t * 14)], gr: [0.3, 1.72 + 0.03 * Math.cos(t * 14)], over: false }); walker(2, GI(2), "gi2", O3(2.6 + 1.6 * (t - 50), 0, -13.6), 1, 0.3, "shock", 3.0); break;
    }
    case 26: { // the tower
      const T0 = TT.T_TOWER; boomAt(O3(TX, 7.2, TZ + 2.4), T0, 11, 3); boomAt(O3(TX, 2.6, TZ + 2.6), T0 + 0.12, 8, 5, false); if (t > T0 + 0.2) fireAt(O3(TX + 0.2, 1.8, TZ + 1.5), 5.2 * (1 - 0.35 * clamp01(t - T0)), 6); if (t > T0 + 0.2) { fireAt(O3(TX - 0.6, 0.2, TZ + 1.4), 4.2, 3); fireAt(O3(TX + 1.6, 0, TZ + 1.8), 3.2, 4); } else fx2(`fi${PH(t, 2.4, 8)}`, 400, 400, fire(PH(t, 2.4, 8)), O3(TX, 9.7, TZ + 1.6), 1.8); walker(4, GI(4), "gi4", O3(TX + 2.95 - 0.1 * (t - 51), 0, -14.6 - 0.9 * (t - 51)), 0.7, 0.8, "shock", 3.0, t > T0 ? { gl: [-0.42 - 0.08 * Math.sin(t * 13), 1.95 + 0.1 * Math.sin(t * 11)], gr: [0.42 + 0.08 * Math.sin(t * 12), 1.95 + 0.1 * Math.cos(t * 11)], over: false } : { gl: [-0.3, 1.72 + 0.03 * Math.sin(t * 14)], gr: [0.3, 1.72 + 0.03 * Math.cos(t * 14)], over: false }); stream(8, 1.6, 0.8, (u, k) => O3(TX + (hh(k, 95) - 0.5) * 9, 8 + 4 * hh(k, 96) + 2 * u, TZ + 3 + 6 * u), 4, false); break;
    }
    case 27: { // the general's car
      const T0 = TT.T_CAR, on = t > T0, at = O3(8.45, 0, -9.2); veh("car", "", O3(9.9, 0.05 * (on ? Math.abs(Math.sin(t * 22)) * Math.exp(-3 * (t - T0)) : 0), -11.4)); P(2, GEN, "gen", at, stand(ex<Expr>(t, [0, "proud"], [52.95, "nervous"], [T0, "shock"]), { wave: on ? 0.85 : 0.1, headTilt: on ? q(5 * Math.sin(t * 9), 4) : 0 })); boomAt(O3(10.0, 1.3, -10.4), T0, 5.4, 4); if (on && t > T0 + 0.3) { fireAt(O3(9.1, 1.35, -10.4), 1.5, 5); fireAt(O3(10.2, 1.5, -10.4), 1.9, 2); fireAt(O3(11.3, 1.0, -10.4), 1.3, 3); } if (!on) bat(O3(lerp(12.4, 10.2, glide01((t - 52.4) / 0.6)), lerp(2.6, 0.55, glide01((t - 52.4) / 0.6)), -10.3), 0.55, 2, true, 1); break;
    }
    case 28: { // the ruins, and a thought
      yard([[3, 1.8, -14.4, 0.6], [2, -2.6, -14.8, 1.8]]); smould(); fireAt(O3(4.6, 0, HZ + 0.5), 2.0, 2); const at = O3(-0.45, 0, -12.9); P(2, GEN, "gen", at, stand(ex<Expr>(t, [0, "dazed"], [TT.T_LEARN - 0.05, "neutral"], [55.7, "shock"]), { headTilt: q(4 * Math.sin(t * 2), 4), wave: t > TT.T_LEARN ? 0.55 : 0.1 })); soot(at); smoke("cap", [at[0], 1.95, at[2]], 4, 1.1, 0.24, 0.6, 0.15, 0, "96,82,96", 0.8); P(21, GI(1), "gi1", O3(0.72, 0, -13.2), stand("nervous", { prop: "paper", headTilt: q(4 * Math.sin(t * 3), 4) })); soot(O3(0.72, 0, -13.2)); break;
    }
    case 29: { // it worked!
      smould(); const at = O3(-0.45, 0, -12.9); P(2, GEN, "gen", at, stand(ex<Expr>(t, [0, "shock"], [TT.T_WORKED - 0.08, "grin"], [56.65, "laugh"]), { wave: t > TT.T_WORKED ? q(0.75 + 0.15 * Math.sin(t * 12), 6) : 0.4 })); soot(at); P(21, GI(1), "gi1", O3(0.95, 0, -14.2), stand("dazed")); break;
    }
    case 30: { // the mock-up town
      const at = O3(0.75, 0, -5.4); P(5, SCI, "sci", at, stand(ex<Expr>(t, [0, "stern"], [58.3, "grin"]), { prop: "paper", headTilt: q(4 * Math.sin(t * 3), 4) })); P(21, GI(2), "gi2", O3(-0.95, 0, -5.9), stand("smile", { prop: "photo" })); for (const [k, x, z, w] of [[0, -1.1, -9.75, 1.5], [1, 0.9, -9.6, 1.2], [2, -6.6, -9.7, 1.5], [3, 7.2, -9.7, 1.6]] as const) if (t > 57.3 + 0.22 * k) fireAt(O3(x, 3.05, z), w * clamp01((t - 57.3 - 0.22 * k) * 4), k + 1); stream(8, 1.8, 0.6, (u, k) => O3((hh(k, 15) - 0.5) * 9, 6 - 2.2 * u + hh(k, 16), -8.5 - 3 * u), 2, true); break;
    }
    case 31: { // the sums
      const n = t < 59.6 ? 0 : Math.min(10, Math.floor((t - 59.6) / 0.085)), at = AO(-1.02, 0, -2.2); wall(`chk${n}`, 1160, 598, chalk(n), AO(0, 2.55, -3.72), 3.2); P(5, SCI, "sci", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_TEN - 0.1, "grin"], [61.8, "proud"]), { wave: t < 61 ? q(0.72 + 0.12 * Math.sin(t * 13), 6) : 0.5, headTilt: 0 })); P(2, GEN, "gen", AO(1.0, 0, -2.2), stand(ex<Expr>(t, [0, "stern"], [TT.T_TEN, "shock"], [61.6, "grin"]), { headTilt: q(4 * Math.sin(t * 2.4), 4), wave: t > 61.6 ? q(0.5 + 0.2 * Math.sin(t * 8), 6) : 0.1 })); break;
    }
    case 32: { // two million dollars
      veh("table", "", L(0, 0, -1.9)); const n = Math.min(5, Math.floor((t - 63.3) / 0.14) + 1); for (let k = 0; k < n; k++) fx2("mny", 310, 216, moneyD, L(-0.78 + 0.39 * k, 0.9 + 0.17 + 0.25 * Math.max(0, 1 - (t - 63.3 - 0.14 * k) / 0.14), -1.72 + 0.05 * (k % 2)), 0.48); for (const [k, x] of [[0, 0.04]] as const) if (t > 63.9 + 0.1 * k) { fx2("bsl", 300, 200, (p) => { p.ell(120, 130, 100, 56, FUR, 10); p.poly([[70, 90], [190, 84], [226, 150], [150, 176], [60, 168]], WING, 9); p.g.save(); p.g.translate(70, 26); p.g.scale(0.62, 0.62); batHead(p, 1); p.g.restore(); }, L(x, 1.335 + 0.008 * Math.sin(t * 2.4 + k), -1.62), 0.44); zs(L(x + 0.1, 1.62, -1.55), 0.1, 3); } P(2, GEN, "gen", L(-0.52, 0, -2.7), stand(ex<Expr>(t, [0, "stern"], [TT.T_READY - 0.4, "angry"]), { headTilt: q(4 * Math.sin(t * 5), 4), wave: 0.55 })); tool("wch", 160, 190, watch(Math.floor(t * 4) % 8), L(-0.52, 0, -2.7), 0.2, 0.05 * Math.sin(t * 8), 80, 20, 0.36, 1.25); adams(AD, "ad", L(0.62, 0, -2.75), stand(ex<Expr>(t, [0, "nervous"], [TT.T_READY, "smile"]), { wave: q(0.4 + 0.15 * Math.sin(t * 6), 6) })); sweat(L(0.62, 0, -2.75), 2); break;
    }
    case 33: { // into the bin
      const st = t > 66.7, dr = clamp01((t - TT.T_DROPI - 0.05) / 0.42), at = AO(-0.35, 0, -2.5); veh("bin", "", AO(0.42, 0, -2.0)); P(2, GEN, "gen", at, stand(ex<Expr>(t, [0, "stern"], [TT.T_DROPI, "tired"]), { ...(dr > 0 ? { wave: 0.4 } : { gr: [0.42, 1.24] as [number, number] }), headTilt: q(3 * Math.sin(t * 2.4), 4) })); if (dr <= 0) fx2("ffol", 120, 120, fistCard(-1), AO(0.05, 1.2, -2.06), 0.17); if (dr < 1) fx2(`fol${st ? 1 : 0}`, 600, 440, folder(st ? 1 : 0), AO(0.3 + 0.12 * dr, lerp(1.3, 0.62, dr * dr), -2.1 + 0.1 * dr), 0.66 * (1 - 0.35 * dr), { rot: 0.1 + 0.5 * dr }); if (dr >= 1) { fx2("fole", 300, 120, (p) => { p.poly([[14, 116], [40, 14], [270, 40], [250, 116]], "#e8c078", 11); }, AO(0.42, 0.8, -2.1), 0.44); dust("bin", AO(0.42, 0.7, -1.9), TT.T_DROPI + 0.46, 0.4, 0.6); } break;
    }
    case 34: { // the relieved bat
      const a = 0.16 * Math.sin(t * 2.4); fx2("brn", 900, 200, (p) => { p.stroke([[10, 60], [300, 40], [600, 56], [890, 30]], 42, INKC); p.stroke([[10, 60], [300, 40], [600, 56], [890, 30]], 26, "#a8744c"); p.stroke([[640, 52], [720, 130]], 26, INKC); p.stroke([[640, 52], [720, 130]], 12, "#a8744c"); }, O3(0, 2.22, -10.02), 3.0); hang(O3(0, 2.26, -10), 0.74, t < 69.3 ? 3 : 4, false, { rot: a }); hang(O3(-0.78, 2.26, -10), 0.46, 4, false, { rot: -a * 0.7 }); hang(O3(0.72, 2.2, -10), 0.44, 1, false, { rot: a * 0.6 }); sweat(O3(0, 0, -9.9), 1); stream(10, 3, 0.7, (u, k) => O3((hh(k, 25) - 0.5) * 12, 3 + 3 * hh(k, 26) + u, -22 + 6 * u), 0, false, true); break;
    }
    case 35: { // home
      stream(44, 2.8, 0.7, (u0, k) => { const u = 1 - u0, a = u * 5 + hh(k, 41) * 6.283, r = 0.6 + 2.6 * u; return O3(r * Math.cos(a) * 1.3 - 4 * u * u, 1.8 + 6.5 * u ** 1.2 + 1.2 * hh(k, 43), -22 + 12 * u); }, 0, false, true); for (const [k, x, w] of [[0, -0.55, 1.9], [1, 0.95, 1.5]] as const) { const v = (t - 70.2) / 1.8, at = O3(x + 0.3 * v, 2.7 + 0.5 * k + 0.12 * Math.sin(t * 6 + k), -10.5 - 5 * v - 1.5 * k); bat(at, w, 4, false, k); fx2("sut", 220, 164, suitcase, [at[0], at[1] - w * 0.34, at[2] + 0.03], w * 0.38, { rot: 0.12 * Math.sin(t * 6) }); } break;
    }
    case 36: { // one airfield
      yard([[0, -3.4, -8.6, 1.1], [2, 3.8, -9.4, 1.8], [3, -2.3, -12.4, 0.6]]); smould(); fireAt(O3(-5.2, 0, HZ + 0.8), 2.2, 1); fireAt(O3(5.4, 0, HZ - 1), 1.8, 2); veh("carx", "", O3(8.6, 0, -12.5), 0.3); smoke("cx", O3(8.6, 1.2, -12.5), 5, 2.6, 1.2, 3, 1, 0, "96,82,96", 0.7); P(2, GEN, "gen", O3(-1.1, 0, -7.6), stand("tired", { headTilt: q(4 * Math.sin(t * 2), 4) })); P(21, GI(1), "gi1", O3(0.98, 0, -8.0), stand("sad", { gl: [0.12, 0.95], gr: [0.5, 1.0], headTilt: q(4 * Math.sin(t * 2 + 1), 4) })); P(22, GI(2), "gi2", O3(2.6, 0, -8.8), stand("dazed", { prop: "cane" })); stream(7, 3.2, 0.8, (u, k) => O3(-8 + 16 * u, 6 + 2 * hh(k, 36) + 0.5 * Math.sin(u * 9 + k), -18 - 4 * hh(k, 37)), 4, false); { const b = O3(0.98, 0, -8.0); fireAt(O3(1.78, 0, -8.1), 0.5, 7, false); held("bkt", 200, 210, (p) => { p.stroke([[36, 60], [100, 8], [164, 60]], 13, INKC); p.poly([[24, 60], [176, 60], [152, 198], [48, 198]], "#8fb0c8", 11); p.ell(100, 60, 76, 16, "#4a6a8c", 9); }, b, 0.31, 0.86, 0.14, 0.4, { rot: -0.9 }); for (let k = 0; k < 4; k++) { const u = ((t * 1.7 + k / 4) % 1 + 1) % 1; held("drp", 60, 70, drop, b, 0.6 + 0.12 * u, 0.86 - 0.8 * u * u, 0.16, 0.11); } } break;
    }
    case 37: { // their own
      smould(); fireAt(O3(4.9, 0, HZ + 0.8), 2.4, 1, false); for (const [k, x, w] of [[0, -1.15, 1.0], [1, 0.0, 1.25], [2, 1.15, 1.0]] as const) { const own = t > TT.T_OWN - 0.05, e = k === 1 ? (own ? (t > 75.55 ? 4 : 3) : 0) : t < 75.0 ? 4 : k === 0 ? 5 : 3, sh = k === 1 && own ? 0.12 * Math.exp(-(t - TT.T_OWN) * 3) * Math.sin((t - TT.T_OWN) * 16) : 0; hang(O3(x, 2.13, 3.12), w, e, false, { rot: sh + 0.04 * Math.sin(t * 2 + k * 1.7) }); smoke(`bt${k}`, O3(x, 1.2, 3.05), 3, 1.6, 0.16, 0.5, 0.1, 0, "96,82,96", 0.6); } for (const [k, x, w] of [[0, -1.32, 0.62], [1, 1.45, 0.46], [2, 0.35, 0.34]] as const) { const n = PH(t + 0.3 * k, 2.4, 8); fx2(`fi${n}`, 400, 400, fire(n), O3(x, 3.2 + 0.4 * w, 3.32), w); } break;
    }
  }
  return out;
};
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
