// "Robert Smalls" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxBurst, fxStars, fxPuff, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import * as WS from "./world_sets";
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
const { T_STRAW, T_ENSL, T_STEER, T_GUNS, T_SLEEP, T_THREE, T_COAT, T_HAT2, T_WIVES: T_WIV, T_FIVE, T_FACE, T_PULL, T_WHIS, T_SIG, T_LET, T_PASS, T_FOG, T_AIM, T_UP, T_SHEET, T_GOOD, T_BROUGHT, T_OLD, T_1500, T_VOTE, T_BOUGHT, T_HOUSE, T_HIM,
  Rm, Hs, Ft, Un, S: SHP, JET, QY, DK, PH: PHF, UD } = TT;
const SK = ["#f7d9b8", "#efc49c", "#8a5a3c", "#6e452e", "#a06c48", "#7c4e34"];
const STRAW = "#ecd084";
/** Robert Smalls: 23, a short moustache; working shirt by day, the captain's navy coat and straw hat by night */
const SMW: Outfit = { jacket: "#d8c49a", pants: "#4a5a74", boots: "#3a2a22", hat: "hair", hair: "#1c1418", moustache: "#1c1418", belt: "#6a4428", skin: SK[2] };
const SMC: Outfit = { jacket: "#2c3e6c", pants: "#d8ceb8", boots: "#241c20", hat: "fedora", cap: STRAW, hair: "#1c1418", moustache: "#1c1418", buttons: "#ecc04a", skin: SK[2] };
const SMCN = { ...SMC, hat: "hair", look: { cut: "coat", specs: false } } as Outfit;
const SMX: Outfit = { jacket: "#2a2a38", pants: "#3a3a48", boots: "#1c1a20", hat: "hair", hair: "#1c1418", moustache: "#1c1418", beard: "#1c1418", buttons: "#d8b050", skin: SK[2] };
/** the captain and two mates: grey coats; the captain owns the straw hat */
const CAP: Outfit = { jacket: "#8a8e9c", pants: "#6a6e7c", boots: "#241c20", hat: "fedora", cap: STRAW, moustache: "#8a6a48", beard: "#8a6a48", buttons: "#ecc04a", build: "stout", skin: SK[0] };
const MATE = (v: number): Outfit => ({ jacket: ["#9a9eaa", "#7e8290"][v % 2], pants: "#5a5e6c", boots: "#241c20", hat: "cap", look: { capk: "kepi" }, cap: ["#7e8290", "#9a9eaa"][v % 2], moustache: v % 2 ? "#3a2a22" : undefined, hair: "#6a4a2a", buttons: "#ecc04a", skin: SK[v % 2] } as Outfit);
const CREW = (v: number): Outfit => ({ jacket: ["#b8583c", "#5a7a68", "#c89a4a", "#7a6a9a"][v % 4], pants: ["#4a5060", "#5a4a40"][v % 2], boots: "#2e2220", hat: v % 2 ? "cap" : "hair", cap: ["#4a4450", "#3c4a5c"][(v >> 1) % 2], hair: "#1c1418", belt: "#3a2a22", beard: v === 2 ? "#2a2024" : undefined, skin: SK[2 + (v % 4)] });
const HAN: Outfit = { jacket: "#c8503c", pants: "#4a3a3a", boots: "#3a2a22", hat: "bonnet", hair: "#1c1418", dress: "#c8503c", skin: SK[4] };
const MAM = (v: number): Outfit => ({ jacket: ["#4a7a8a", "#d8a040"][v % 2], pants: "#4a3a3a", boots: "#3a2a22", hat: v % 2 ? "long" : "bonnet", hair: "#1c1418", dress: ["#4a7a8a", "#d8a040"][v % 2], skin: SK[3 + (v % 2)] });
const KID = (v: number): Outfit => ({ jacket: ["#f0d8a0", "#7ab0c8", "#e8886a"][v % 3], pants: "#5a5060", boots: "#3a2a22", hat: v % 2 ? "cap" : "hair", cap: "#8a5a3a", hair: "#1c1418", build: "kid", skin: SK[2 + (v % 3)] });
const USN = (v: number): Outfit => ({ jacket: "#2c4a86", pants: v % 2 ? "#f0ece0" : "#2c3e6c", boots: "#1c1a20", hat: "cap", look: { capk: "sailor" }, cap: "#24386a", moustache: v % 3 === 1 ? "#8a4a28" : undefined, beard: v % 3 === 2 ? "#5a3a24" : undefined, hair: "#6a4428", belt: "#f0ece0", skin: SK[v % 3 === 0 ? 4 : v % 2] } as Outfit);
const UCAP: Outfit = { jacket: "#243a72", pants: "#f0ece0", boots: "#1c1a20", hat: "cap", look: { capk: "kepi" }, cap: "#1c2c58", beard: "#d8d0c4", moustache: "#d8d0c4", epaulets: "#ecc04a", buttons: "#ecc04a", build: "stout", skin: SK[1] } as Outfit;
const SOLD: Outfit = { jacket: "#8e92a0", pants: "#6a7090", boots: "#241c20", hat: "cap", look: { capk: "kepi" }, cap: "#747a8a", moustache: "#6a4428", belt: "#2a2228", buttons: "#ecc04a", skin: SK[0] } as Outfit;
const MEM = (v: number): Outfit => ({ jacket: ["#3a3a48", "#5a4438", "#44505e", "#4a3a4e"][v % 4], pants: "#3a3a44", boots: "#1c1a20", hat: "hair", hair: ["#d8d4cc", "#4a3222", "#1c1418", "#a87a48"][v % 4], beard: v % 2 ? ["#4a3222", "#a87a48"][(v >> 1) % 2] : undefined, moustache: ["#d8d4cc", "#4a3222", "#1c1418", "#a87a48"][v % 4], buttons: "#d8b050", skin: SK[v % 4 === 2 ? 5 : v % 2] });
const CLERK: Outfit = { jacket: "#3e4a5e", pants: "#3a3a44", boots: "#1c1a20", hat: "hair", hair: "#a87a48", moustache: "#a87a48", buttons: "#d8b050", skin: SK[1] };

const { FORTS } = WS;
const PORTX = [-12, -7, -2, 3, 8, 13]; const HX = TT.HOUSE[0], HZ = TT.HOUSE[2];
const glide01 = (x: number) => smooth(clamp01(x));
// ---- effect drawings ----
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = puffDraw;
const veilDraw = (seed: number) => (p: Pen) => { const g = p.g; for (let i = 0; i < 9; i++) { const x = 90 + i * 78, y = 100 + 34 * Math.sin(seed * 2 + i * 1.7), r = 80 + 26 * Math.sin(i * 2.1 + seed); const gr = g.createRadialGradient(x, y, 4, x, y, r); gr.addColorStop(0, "rgba(240,246,255,0.42)"); gr.addColorStop(1, "rgba(240,246,255,0)"); g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1.7, 0.7); g.translate(-x, -y); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); } };
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
// ---- drawings ----
/** the straw hat on its own (600 x 340), the same drawing as on his head */
const hatDraw = (p: Pen) => { p.ell(300, 232, 262, 62, "#d8b868", 12); p.poly([[158, 224], [174, 82], [232, 46], [300, 62], [368, 46], [426, 82], [442, 224]], STRAW, 12); p.poly([[156, 176], [444, 176], [446, 226], [154, 226]], "#2a2230", 0); p.ell(300, 232, 262, 62, null as never, 0); p.arc(300, 224, 143, 24, 0, 180, 12); for (const x of [208, 256, 304, 352, 398]) p.stroke([[x, 92], [x - 4, 168]], 5, "#c8a458"); };
const flagDraw = (kind: "bars" | "us" | "sheet", ph: number) => (p: Pen) => {
  const g = p.g, W = 600, H = 380, wv = (x: number) => 22 * (x / W) * Math.sin((x / W) * 7 - ph * 2 * Math.PI), pts: [number, number][] = [];
  for (let i = 0; i <= 14; i++) pts.push([14 + (i * W) / 14, 40 + wv((i * W) / 14)]); for (let i = 14; i >= 0; i--) pts.push([14 + (i * W) / 14, 40 + H + wv((i * W) / 14)]);
  p.clip(pts, () => { const col2 = (c: string, y0: number, y1: number, x0 = 0, x1 = W) => { g.fillStyle = c; g.beginPath(); for (let x = x0; x <= x1; x += 20) g.lineTo(14 + x, 40 + y0 + wv(x)); for (let x = x1; x >= x0; x -= 20) g.lineTo(14 + x, 40 + y1 + wv(x)); g.fill(); };
    if (kind === "sheet") { col2("#fbf8f0", 0, H); for (const x of [120, 260, 400, 520]) { g.strokeStyle = "rgba(150,150,180,.5)"; g.lineWidth = 12; g.beginPath(); g.moveTo(x, 30); g.quadraticCurveTo(x + 30, 200, x - 10, 460); g.stroke(); } }
    else if (kind === "bars") { col2("#c23a34", 0, H / 3); col2("#f4eedf", H / 3, (2 * H) / 3); col2("#c23a34", (2 * H) / 3, H); col2("#2c3f74", 0, (2 * H) / 3, 0, 240); g.fillStyle = "#fff"; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(134 + 70 * Math.cos(i * 0.898), 166 + 70 * Math.sin(i * 0.898) + wv(120), 15, 0, 7); g.fill(); } }
    else { for (let i = 0; i < 13; i++) col2(i % 2 ? "#f4eedf" : "#c23a34", (i * H) / 13, ((i + 1) * H) / 13 + 1); col2("#2c3f74", 0, (7 * H) / 13, 0, 250); g.fillStyle = "#fff"; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { g.beginPath(); g.arc(40 + x * 40, 66 + y * 38 + wv(x * 40), 9, 0, 7); g.fill(); } } });
  p.poly(pts, null, 11);
};
const foamDraw = (seed: number) => (p: Pen) => { const g = p.g; g.lineCap = "round"; for (let i = 0; i < 15; i++) { const x = 30 + ((i * 67 + seed * 41) % 340), y = 30 + ((i * 97 + seed * 23) % 340), w = 30 + ((i * 31) % 50), k = 1 - Math.abs(x - 200) / 230; g.fillStyle = `rgba(240,248,255,${(0.75 * k).toFixed(2)})`; g.beginPath(); g.ellipse(x, y, w * 0.7, 10 + (i % 3) * 5, 0.2, 0, 7); g.fill(); } };
const splash = (k: number) => (p: Pen) => { const g = p.g; for (const [dy, c] of [[8, "#a8c4e0"], [-4, "#f4faff"]] as const) for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI, d = 50 + 90 * k, r = (34 - 20 * k) * (0.7 + 0.3 * (i % 3)); g.fillStyle = c; g.beginPath(); g.arc(200 + d * 1.2 * Math.cos(a), 220 + d * Math.sin(a) * (0.6 + 0.4 * (i % 2)) + dy, r, 0, 7); g.fill(); } };
const spark = (p: Pen) => p.ell(16, 16, 11, 11, "#ffb040", 0);
const glint = (p: Pen) => { const g = p.g; for (let i = 0; i < 40; i++) { const y = 10 + i * 9.6, w = 30 + 90 * hh(i, 3) * (0.4 + i / 50), x = 200 + (hh(i, 4) - 0.5) * 120; g.fillStyle = `rgba(210,224,255,${(0.5 * hh(i, 5)).toFixed(2)})`; g.beginPath(); g.ellipse(x, y, w, 2.6, 0, 0, 7); g.fill(); } };
const moonDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 60, 200, 200, 200); gr.addColorStop(0, "rgba(200,215,255,.55)"); gr.addColorStop(1, "rgba(160,180,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); g.fillStyle = "#f4f2e2"; g.beginPath(); g.arc(200, 200, 68, 0, 7); g.fill(); g.fillStyle = "rgba(180,184,200,.6)"; for (const [x, y, r] of [[180, 180, 14], [222, 206, 18], [190, 228, 9]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
/** the harbour chart: land, the ship's route, five forts that light up one by one (1000 x 620) */
const chartDraw = (n: number, k: number) => (p: Pen) => {
  const g = p.g, M = (a: [number, number][]) => a.map(([x, y]) => [620 - y, x] as [number, number]); p.poly(M([[8, 8], [992, 12], [988, 612], [10, 608]]), "#efe2bf", 9); p.poly(M([[30, 30], [970, 32], [966, 590], [32, 588]]), "#a9c8d4", 6);
  p.poly(M([[30, 30], [560, 30], [470, 90], [330, 110], [250, 200], [160, 230], [120, 330], [30, 380]]), "#e2cd98", 6); p.poly(M([[620, 32], [970, 32], [968, 130], [860, 160], [740, 126], [640, 90]]), "#e2cd98", 6); p.poly(M([[30, 588], [30, 470], [170, 440], [300, 470], [420, 440], [560, 480], [700, 440], [820, 520], [860, 590]]), "#e2cd98", 6);
  label(p, "CHARLESTON", 446, 92, 42, "#5a4030", "serif", 250); g.save(); g.setLineDash([22, 16]); g.strokeStyle = "#7a5a8a"; g.lineWidth = 7; const R = M([[250, 250], [400, 290], [560, 320], [700, 270], [840, 230], [950, 210]]); g.beginPath(); g.moveTo(...R[0]); for (const q2 of R.slice(1)) g.lineTo(...q2); g.stroke(); g.restore();
  const u = clamp01(k) * (R.length - 1), i0 = Math.min(R.length - 2, Math.floor(u)), f = u - i0, sx = lerp(R[i0][0], R[i0 + 1][0], f), sy = lerp(R[i0][1], R[i0 + 1][1], f);
  FORTS.forEach(([fx, fy], i) => { const x = 620 - fy, y = fx; const on = i < n; if (on) { g.fillStyle = "rgba(214,46,40,.24)"; g.beginPath(); g.arc(x, y, 82, 0, 7); g.fill(); g.strokeStyle = "rgba(214,46,40,.7)"; g.lineWidth = 5; g.stroke(); } p.poly([[x - 34, y + 24], [x - 34, y - 14], [x - 20, y - 14], [x - 20, y - 26], [x - 7, y - 26], [x - 7, y - 14], [x + 7, y - 14], [x + 7, y - 26], [x + 20, y - 26], [x + 20, y - 14], [x + 34, y - 14], [x + 34, y + 24]], on ? "#d62e28" : "#b8a888", 7); });
  p.poly([[sx - 30, sy - 4], [sx + 34, sy - 4], [sx + 20, sy + 18], [sx - 24, sy + 18]], "#3a2e44", 5); p.poly([[sx - 8, sy - 34], [sx + 4, sy - 34], [sx + 4, sy - 4], [sx - 8, sy - 4]], "#f4eedf", 5);
};
const billDraw = (n: number) => (p: Pen) => { for (let i = 0; i < n; i++) { const y = 250 - i * 17, x = 8 * Math.sin(i * 2.4); p.poly([[40 + x, y], [560 + x, y - 4], [562 + x, y + 34], [42 + x, y + 38]], i % 2 ? "#a8c890" : "#bcd8a4", 6); } const y = 250 - (n - 1) * 17; p.poly([[266, y - 6], [336, y - 6], [338, y + 38 + (n - 1) * 17], [268, y + 40 + (n - 1) * 17]], "#f4eedf", 5); };
const arm = (sleeve: string, skin: string, bend: number) => (p: Pen) => { p.line([[70, 560], [170, 330 - 40 * bend], [230, 150]], sleeve, 88); p.ell(236, 116, 50, 46, skin, 10); for (let i = 0; i < 4; i++) p.ell(206 + i * 20, 84, 14, 22, skin, 7); };
const shovelDraw = (load: boolean) => (p: Pen) => { p.band([[30, 60], [430, 150]], "#a87440", 18, 7, "round"); p.poly([[410, 108], [560, 130], [580, 190], [420, 196]], "#6a6474", 9); if (load) for (const [x, y] of [[450, 118], [500, 112], [540, 130], [478, 92]] as const) p.ell(x, y, 30, 24, "#2a2630", 6); };
const zzz = (p: Pen) => label(p, "Z", 60, 64, 96, "#f4f0ff", "sans-serif", 200);
const frameDraw = (p: Pen) => { const g = p.g; g.save(); g.lineWidth = 78; g.strokeStyle = "#2a1622"; g.beginPath(); g.ellipse(500, 850, 452, 780, 0, 0, 7); g.stroke(); g.lineWidth = 58; g.strokeStyle = "#a8703a"; g.beginPath(); g.ellipse(500, 850, 452, 780, 0, 0, 7); g.stroke(); g.lineWidth = 12; g.strokeStyle = "#e0b060"; g.beginPath(); g.ellipse(500, 850, 438, 766, 0, 0, 7); g.stroke(); g.restore(); };
const coatDraw = (p: Pen) => { p.poly([[150, 60], [250, 40], [300, 80], [350, 40], [450, 60], [540, 380], [470, 410], [430, 260], [440, 640], [160, 640], [170, 260], [130, 410], [60, 380]], "#2c3e6c", 12); p.stroke([[300, 84], [300, 636]], 7, "#1a2444"); for (let i = 0; i < 5; i++) for (const x of [262, 338]) p.ell(x, 180 + i * 84, 13, 13, "#ecc04a", 5); };
const keyDraw = (p: Pen) => { p.arc(90, 80, 46, 46, 0, 360, 22, "#e0b040"); p.band([[130, 80], [330, 80]], "#e0b040", 20, 7, "round"); p.poly([[270, 86], [270, 134], [294, 134], [294, 108], [312, 108], [312, 128], [334, 128], [334, 86]], "#e0b040", 7); };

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
  const flyers = (cx: number, cy: number, cz: number, n = 3, r = 9, c = "#3a3440", sc = 0.9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `b${c}${ph}`, 200, 120, bird(ph, c), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sc, sc * 0.6); } };
  const smoke = (key: string, at: V3, n: number, life: number, size: number, rise: number, dx: number, dz: number, c = "200,196,190", a0 = 0.8) => {
    for (let k = 0; k < n; k++) { const u = (((t / life + k / n) % 1) + 1) % 1, seed = (k % 5) + 1, a = q(a0 * (1 - u) * Math.min(1, u * 6), 10);
      card(out, `sm${key}${seed}${a}`, 400, 300, smokeDraw(seed, a, c), [at[0] + dx * u, at[1] + rise * u, at[2] + dz * u], size * (0.5 + u), size * 0.75 * (0.5 + u), { soft: true }); }
  };
  /** a point facing the lens, dz metres nearer to it than the card at `at` (for hand props over a figure) */
  const near = (at: V3, dx: number, dy: number, dn: number): V3 => { const ex2 = cam.pos.x - at[0], ez = cam.pos.z - at[2], l = Math.hypot(ex2, ez) || 1; return [at[0] + cam.right.x * dx + (ex2 / l) * dn, at[1] + dy, at[2] + cam.right.z * dx + (ez / l) * dn]; };
  const L = (x: number, y: number, z: number): V3 => SHP(id, f0, x, y, z);
  const night = s.light === "night";
  // ---- the Planter: her hull, smoke, sparks, wake, wheel, lantern, flag
  const sail = TT.shipZ(id, f0);
  const steering = 0.5 * Math.sin(t * 1.1);
  if (sail && s.set === "harb" && id !== 26 && id !== 30) {
    veh("planter", "", L(0, 0, 0));
    if (id !== 5 && id !== 7) veh("wheel", "", L(0, PHF + 0.68, 4.02), 0, { s: 0.86, roll: id === 1 ? 2.6 * glide01(t / 1.2) : steering });
    if (night || id === 24) veh("lantern", "", L(-1.15, PHF + 2.92, 5.2));
    if (![5, 7, 28, 29, 31].includes(id)) smoke(night ? "n" : "d", L(0, UD + 10.2, -3.2), 9, 4.2, 4.4, 5, -1.2, id === 4 ? -3 : -11, night ? "92,92,128" : "110,100,110", 0.75);
    if ([1, 2, 13, 18].includes(id)) for (let k = 0; k < 16; k++) { const u = (t * 0.7 + k / 16) % 1; card(out, "spk", 32, 32, spark, L(0.7 * Math.sin(k * 2.7 + u * 3), UD + 10.2 + 4 * u, -3.4 - 7 * u), 0.2 * (1 - u) + 0.05, 0.2 * (1 - u) + 0.05, { soft: true }); }
    const mv = [1, 2, 3, 6, 13, 15, 17, 18, 19, 20, 21, 22, 23, 24, 25].includes(id);
    if (mv) { for (const sd of [-1, 1]) { for (let k = 0; k < 6; k++) { const u = (t * 0.55 + k / 6) % 1; card(out, `fm${k % 3}`, 400, 400, foamDraw(k % 3), L(sd * (5.4 + 1.2 * u), 0.06 + 0.012 * k, -8 - 16 * u), 3.4 + 3 * u, 5, { flat: true, soft: true }); } for (let k = 0; k < 4; k++) { const u = (t * 0.9 + k / 4) % 1; card(out, `fm${k % 3}`, 400, 400, foamDraw(k % 3), L(sd * (1.2 + 5 * u), 0.05 + 0.012 * k, 20.5 - 12 * u), 1.6 + 1.6 * u, 4.2, { flat: true, soft: true, rot: -sd * 0.42 }); }
      for (let k = 0; k < 3; k++) { const u = (t * 1.6 + k / 3) % 1, kk = q(u, 6); card(out, `sp${kk}`, 400, 260, splash(kk), L(sd * 5.4, 0.5 + 0.8 * u, k % 2 ? -8.1 : -0.4), 2.6, 1.7); } } }
    if (![26, 27, 28, 29, 30, 31].includes(id)) { const ph = q(((t * 1.1) % 1), 10); card(out, `flb${ph}`, 628, 460, flagDraw("bars", ph), L(1.05, DK + 4.9, -22.3), 2.2, 1.6, id === 2 || id === 4 || id === 13 ? { yaw: 0 } : {}); }
  }
  if (night && s.set === "harb") { // moon and its road on the water, ahead of whatever the lens sees
    const fx2 = -cam.right.z, fz2 = cam.right.x, sg = Math.sign(fx2 * (TT.camAt(id, f0).look[0] - cam.pos.x) + fz2 * (TT.camAt(id, f0).look[2] - cam.pos.z)) || 1;
    if (id === 2 || id === 13 || id === 18 || id === 17) card(out, "moon", 400, 400, moonDraw, [cam.pos.x + sg * fx2 * 330 + cam.right.x * (id === 17 ? 40 : -46), id === 18 ? 150 : 128, cam.pos.z + sg * fz2 * 330 + cam.right.z * (id === 17 ? 40 : -46)], 90, 90, { soft: true });
  }
  const guns = () => { veh("cannon", "#3a3842", L(-1.7, DK, 11.4), -0.25); veh("cannon", "#4a4656", L(1.75, DK, 11.9), 0.22); veh("gunbarrel", "#5a4a3a", L(-0.05, DK + 0.62, 10.2), Math.PI / 2); };
  /** at the wheel: a fist on each side of the rim, unless a shot gives a hand something else to do */
  const helm = (o: Outfit, key: string, fo: FrontOpts) => { const w = 0.05 * Math.sin(t * 1.7), free = fo.prop === "salute"; P(1, o, key, L(0, PHF, 3.75), { gl: [-0.41, 0.98 + w], ...(free ? {} : { gr: [0.41, 0.98 - w] as [number, number] }), ...fo }, { blob: false }); };
  if (night && sail && Math.hypot(cam.pos.x - L(0, 0, 3.7)[0], cam.pos.z - L(0, 0, 3.7)[2]) < 12) card(out, "glw", 400, 400, glowDraw, L(-1.1, PHF + 2.4, 4.6), 2.6, 2.6, { soft: true });
  const HEAD = 1.42; // height of a standing adult's head centre above the soles

  switch (id) {
    case 1: {
      helm(SMC, "smc", stand(ex<Expr>(t, [0, "angry"], [0.95, "stern"]), { prop: "hold", tilt: 5 * Math.sin(t * 5), headTilt: 0.1 * Math.sin(t * 4) }));
      break;
    }
    case 2: { helm(SMC, "smc", stand("stern", { prop: "hold" })); guns(); break; }
    case 3: {
      const on = t >= T_STRAW + 0.12, u = clamp01((t - 3.1) / (T_STRAW + 0.12 - 3.1)), fit = smooth((u - 0.7) / 0.3), y = lerp(1.12, 1.98, smooth(u * 1.7)) - 0.285 * fit, at = L(0, PHF, 3.75);
      helm(on ? SMC : SMCN, on ? "smc" : "smcn", stand(ex<Expr>(t, [2.8, "stern"], [T_STRAW - 0.5, "neutral"], [T_STRAW + 0.3, "smile"]), { ...(on ? {} : { gr: [0.3, y] as [number, number] }), headTilt: on ? 0.09 : -0.06, tilt: 1.5 * Math.sin(t * 2) }));
      if (!on) card(out, "hat", 600, 340, hatDraw, near(at, 0.02, y, 0.22), lerp(0.86, 0.63, fit), lerp(0.49, 0.36, fit), { rot: 0.24 * (1 - u) });
      break;
    }
    case 4: {
      const g0 = (x: number, z: number): V3 => [x, QY, z];
      walker(10, CREW(0), "c0", g0(13.5, 2 + 1.1 * (t - 5.3)), 0, 1, "tired"); walker(11, CREW(2), "c2", g0(11, 20 - 1.1 * (t - 5.3)), 0, -1, "neutral"); walker(12, MATE(0), "m0", g0(15.5, 10 - 0.9 * (t - 5.3)), 0, -1, "stern"); walker(13, CREW(1), "c1", g0(10, -6 + 1.1 * (t - 5.3)), 0, 1, "tired");
      flyers(-2, 13, 14, 5, 9, "#f4f0ea", 1.2); guns(); for (const [x, y, z] of [[30, 14.8, 8], [30, 15, -24], [31, 15, 46]] as const) smoke(`ch${z}`, [x, y, z], 4, 4, 2.2, 5, -2, 0, "214,206,206", 0.55);
      break;
    }
    case 5: {
      // he hauls a rope hand over hand; the mate behind him points and shouts
      const pull = Math.sin(t * 5), at: V3 = [9.95, QY, 13.9];
      P(1, SMW, "smw", at, stand(ex<Expr>(t, [0, "stern"], [T_ENSL - 0.05, "sad"], [T_ENSL + 0.7, "angry"]), { gl: [-0.24, 0.66 + 0.05 * pull], gr: [0.06, 0.62 - 0.05 * pull], tilt: 5 * pull, headTilt: 0.08 * pull }));
      P(14, MATE(1), "m1", [9.45, QY, 11.95], stand(ex<Expr>(t, [0, "angry"], [9.7, "stern"], [10.2, "angry"]), { prop: "point", headTilt: -0.08 + 0.05 * Math.sin(t * 9) }));
      card(out, `rope${q(pull, 4)}`, 700, 500, (p: Pen) => { const d = 26 * q(pull, 4); const r2: [number, number][] = [[0, 90], [90, 150 + d], [200, 176 + d], [330, 180 - d], [420, 210 - d], [470, 300], [440, 390], [500, 415], [600, 420]]; for (const [w2, c2] of [[30, "#2a1e22"], [17, "#d8b880"]] as const) { p.stroke(r2, w2, c2); for (const k of [0, 1, 2]) { p.g.strokeStyle = c2; p.g.lineWidth = w2; p.g.beginPath(); p.g.ellipse(580, 436 - k * 16, 74, 20, 0, 0, 7); p.g.stroke(); } } }, near(at, 0.12, 0.46, 0.14), 1.5, 1.07);
      walker(15, CREW(3), "c3", [12.6, QY, 7 + 0.9 * (t - 8.8)], 0, 1, "tired"); veh("crate", "", [8.0, QY, 15.0], 0.3); flyers(2, 9, 0, 3, 7, "#f4f0ea", 1);
      break;
    }
    case 6: {
      P(1, { ...SMW, back: true, skin: "#2c2024" } as Outfit, "smwb", L(0, PHF, 3.7), stand("neutral", { gl: [-0.4, 1.0], gr: [0.4, 1.0], over: false, tilt: 3 * steering }), { blob: false }); guns();
      P(16, { ...MATE(0), back: true, skin: "#4a3020" } as Outfit, "m0b", L(-1.5, DK, 14.5), stand("neutral", { headTilt: 0.05 }), { blob: false }); flyers(L(0, 0, 0)[0] + 3, 11, L(0, 0, 40)[2], 4, 8, "#f4f0ea", 1.2);
      break;
    }
    case 7: {
      const y = lerp(5.6, 4.15, smooth((t - 13.75) / 1.7)), sw = 0.5 * Math.sin((t - 13.6) * 1.9) * (1 - 0.6 * smooth((t - 14) / 1.6)), gp = L(sw, y, 13.2);
      veh("gunbarrel", "#3a3842", gp, Math.PI / 2 + 0.25 * Math.sin(t * 1.4)); card(out, "hoist", 300, 900, (p: Pen) => { for (const x of [40, 260]) { p.stroke([[150, 20], [x, 820]], 20, "#2a1e22"); p.stroke([[150, 20], [x, 820]], 10, "#d8b880"); } p.stroke([[150, 0], [150, 40]], 20, "#2a1e22"); }, [gp[0], gp[1] + 1.45, gp[2] + 0.02], 1.1, 3.0);
      P(17, CREW(0), "c0", L(-0.8, DK, 13.4), stand(ex<Expr>(t, [0, "stern"], [T_GUNS + 0.6, "pained"]), { wave: 0.7 + 0.2 * Math.sin(t * 6), headTilt: 0.1 })); P(18, CREW(1), "c1", L(0.95, DK, 14.4), stand("nervous", { wave: 0.85 + 0.15 * Math.sin(t * 5), headTilt: -0.12 })); P(1, SMW, "smw", L(0.35, DK, 11.2), stand("stern", { prop: "hold", tilt: 3 * Math.sin(t * 5) }));
      veh("cannon", "#4a4656", L(-2.5, DK, 10.0), -0.3); flyers(1, 9, 4, 3, 7, "#f4f0ea", 1);
      break;
    }
    case 8: {
      // down the plank on tiptoe: the captain last, finger up for quiet
      const w = (i: number, o: Outfit, k: string, x0: number, e: Expr) => { const x = x0 + 1.15 * (t - 15.8), y = lerp(2.2, 1.74, clamp01((x - 3.5) / 4.2)); walker(i, o, k, [x, x > 7.6 ? QY : y, 12 + 0.12 * Math.sin(i)], 1, 0.12, e, 1.5, { headTilt: 0.12 * Math.sin(t * 4 + i) }); };
      w(20, CAP, "cap", 6.5, ex<Expr>(t, [0, "nervous"], [17.0, "grin"])); w(21, MATE(1), "m1", 5.1, "yawn"); w(22, MATE(0), "m0", 3.7, "nervous"); veh("lantern", "", [9.3, QY + 1.8, 9.7]); veh("crate", "", [9.3, QY, 9.6], 0.2); veh("crate", "", [9.4, QY + 0.8, 9.5], 0.5);
      break;
    }
    case 9: {
      const br = Math.sin(t * 2.4), at = Rm(1, 0, 0.42, -3.05);
      P(20, { ...CAP, hat: "hair", hair: "#8a6a48", jacket: "#f4eee0" }, "capn", at, { mode: "sit", expr: t > T_SLEEP - 0.2 ? "sleep" : ex<Expr>(t, [0, "yawn"], [18.9, "sleep"]), blink: t > 18.9 ? 1 : 0, headTilt: 0.16 + 0.03 * br }, { blob: false });
      card(out, "hat", 600, 340, hatDraw, Rm(1, -1.05, 1.7, -1.2), 0.62, 0.35, { rot: 0.16 });
      for (let k = 0; k < 3; k++) { const u = (t * 0.5 + k / 3) % 1; card(out, "zz", 120, 128, zzz, Rm(1, 0.35 + 0.35 * u, 1.75 + 0.8 * u, -2.6), 0.2 + 0.25 * u, 0.2 + 0.25 * u); }
      card(out, "glw", 400, 400, glowDraw, Rm(1, 1.75, 1.3, -3.2), 1.8, 1.8, { soft: true });
      break;
    }
    case 10: {
      // the coat and hat on their pegs; a hand, then he steps in
      const u = smooth((t - 21.0) / 0.7), at = Rm(0, lerp(-3.0, -1.35, u), 0, -2.3);
      card(out, "coat", 600, 680, coatDraw, Rm(0, -0.35, 1.52, -3.68), 1.0, 1.14); card(out, "hat", 600, 340, hatDraw, Rm(0, 0.3, 2.12 - 0.3, -3.62), 0.62, 0.35, { rot: 0.12 });
      P(1, SMW, "smw", at, stand(ex<Expr>(t, [0, "nervous"], [21.6, "stern"]), { prop: u > 0.7 ? "point" : "hold", headTilt: 0.1 })); card(out, "glw", 400, 400, glowDraw, Rm(0, -0.75, 2.5, -1.9), 2.1, 2.1, { soft: true });
      break;
    }
    case 11: {
      const coat = t >= T_COAT + 0.05, hat = t >= T_HAT2 + 0.3, u = clamp01((t - (T_HAT2 - 0.45)) / 0.75), at = Rm(0, 0, 0, -1.2);
      P(1, hat ? SMC : coat ? SMCN : SMW, hat ? "smc" : coat ? "smcn" : "smw", at, stand(ex<Expr>(t, [0, "nervous"], [T_COAT + 0.1, "stern"], [T_HAT2 + 0.4, "smile"], [24.45, "stern"]), { prop: "hold", tilt: coat && t < T_COAT + 0.4 ? 5 * Math.sin((t - T_COAT) * 22) : 1.2 * Math.sin(t * 2), headTilt: hat ? 0.1 * Math.sin((t - T_HAT2) * 3) : 0 }));
      if (!coat && t > T_COAT - 0.3) card(out, "coat", 600, 680, coatDraw, near(at, lerp(0.9, 0, smooth((t - T_COAT + 0.3) / 0.33)), 0.95, 0.25), 1.2, 1.36, { rot: 0.3 * (1 - smooth((t - T_COAT + 0.3) / 0.33)) });
      if (!hat && u > 0) { const fit = smooth((u - 0.62) / 0.38); card(out, "hat", 600, 340, hatDraw, near(at, 0.02, lerp(1.1, 2.02, smooth(u * 1.6)) - 0.325 * fit, 0.25), lerp(0.86, 0.63, fit), lerp(0.49, 0.36, fit), { rot: 0.2 * (1 - u) }); };
      { const d = 1.55, F2 = new THREE.Vector3(-cam.right.z, 0, cam.right.x).negate(); card(out, "mir", 1000, 1700, frameDraw, [cam.pos.x + F2.x * d, cam.pos.y - 0.055, cam.pos.z + F2.z * d], 0.78, 1.33); }
      card(out, "glw", 400, 400, glowDraw, Rm(0, -0.75, 2.5, -1.9), 2.1, 2.1, { soft: true });
      break;
    }
    case 12: {
      // the stokers swing coal into the fire doors
      const cyc = (off: number) => { const u = (((t * 1.05 + off) % 1) + 1) % 1; return u < 0.55 ? smooth(u / 0.55) : 1 - smooth((u - 0.55) / 0.45); };
      const st = (i: number, o: Outfit, k: string, x: number, z: number, off: number, e: Expr) => { const c = cyc(off), at = Rm(2, x, 0, z); P(i, o, k, at, stand(e, { gl: [-0.35 * Math.sign(x) * (0.4 + c) - 0.24, 0.74 + 0.2 * c], gr: [-0.35 * Math.sign(x) * (0.4 + c) + 0.24, 0.74 + 0.2 * c], tilt: lerp(-7, 9, c) * -Math.sign(x), headTilt: -0.1 * Math.sign(x) })); card(out, `sh${c < 0.75 && ((t * 1.05 + off) % 1) < 0.55 ? 1 : 0}`, 620, 230, shovelDraw(c < 0.75 && ((t * 1.05 + off) % 1) < 0.55), near(at, -0.35 * Math.sign(x) * (0.4 + c), 0.72 + 0.2 * c, 0.14), 1.3 * -Math.sign(x), 0.48, { rot: (0.25 - 0.45 * c) * -Math.sign(x) }); };
      st(17, CREW(0), "c0", -0.78, -0.8, 0, "stern"); st(18, CREW(2), "c2", 0.86, -1.1, 0.5, "grin");
      for (const x of [-0.72, 0.72]) { const fl = 1 + 0.14 * Math.sin(t * 21 + x * 9); card(out, "glw", 400, 400, glowDraw, Rm(2, x, 1.17, -2.45), 2.3 * fl, 2.3 * fl, { soft: true }); }
      for (let k = 0; k < 12; k++) { const u = (t * 0.8 + k / 12) % 1; card(out, "spk", 32, 32, spark, Rm(2, (k % 2 ? 0.72 : -0.72) + 0.5 * Math.sin(k * 3 + u * 4), 1.2 + 1.5 * u, -2.4 + 1.1 * u), 0.055 * (1 - u) + 0.015, 0.055 * (1 - u) + 0.015, { soft: true }); }
      break;
    }
    case 13: {
      helm(SMC, "smc", stand("stern", { prop: "hold" })); guns(); P(17, CREW(0), "c0", L(3.5, UD, -10), stand("nervous", { wave: 0.5 + 0.3 * Math.sin(t * 3) }), { blob: false });
      veh("lantern", "", [11.4, QY + 1.8, -9.2]); veh("crate", "", [11.4, QY, -9.2], 0.3); veh("crate", "", [11.5, QY + 0.8, -9.3], 0.7); veh("crate", "", [12.5, QY, -8.6], 0.1); break;
    }
    case 14: {
      const v = 2.0, x0 = JET + 12.2 - v * (t - 29.0), run = (i: number, o: Outfit, k: string, dx: number, dz: number, e: Expr) => { const x = Math.max(JET + 7.3 + 0.9 * (dx > 2 ? 1 : 0), x0 + dx); walker(i, o, k, [x, QY, 12 + dz], -1, 0.04, e, 2.6); };
      run(30, HAN, "han", 0, -0.45, "nervous"); run(31, KID(0), "k0", 0.75, 0.55, "shock"); run(32, KID(1), "k1", 2.2, 0.1, "nervous"); run(33, MAM(0), "ma0", 2.9, -0.8, "nervous"); run(34, MAM(1), "ma1", 4.2, 0.6, "nervous"); run(35, KID(2), "k2", 5.0, -0.2, "neutral");
      P(1, SMC, "smc", [JET + 6.6, 1.86, 10.75], stand(ex<Expr>(t, [0, "stern"], [T_WIV, "soft"]), { wave: 0.6 + 0.3 * Math.sin(t * 6), headTilt: 0.1 }), { blob: false }); veh("lantern", "", [JET + 8.2, QY + 1.95, 9.0]);
      break;
    }
    case 15: {
      helm(SMC, "smc", stand(ex<Expr>(t, [0, "neutral"], [32.35, "nervous"], [32.9, "stern"]), { prop: "hold", look: 0.4 * Math.sin(t * 2), headTilt: 0.05 * Math.sin(t * 2) }));
      P(30, HAN, "han", L(-0.5, PHF, 2.85), stand(ex<Expr>(t, [0, "nervous"], [32.6, "shock"]), { headTilt: 0.12, prop: "hug" }), { blob: false }); P(31, KID(0), "k0", L(0.52, PHF + 0.45, 2.95), stand("nervous", { headTilt: 0.16 }), { blob: false });
      break;
    }
    case 16: {
      const n = t < T_FIVE ? 0 : Math.min(5, 1 + Math.floor((t - T_FIVE) / 0.14)), k = q(clamp01((t - 33.0) / 6), 30);
      card(out, `cht${n}${k}`, 620, 1000, chartDraw(n, k), Rm(0, 0, 0.84, 0.0), 0.72, 1.16, { flat: true });
      break;
    }
    case 17: {
      for (let i = 0; i < 5; i++) veh("cannon", "#34323e", Ft(26.3, TT.PAR, -9 + i * 5.4), -Math.PI / 2);
      P(40, SOLD, "sol", Ft(27.3, TT.PAR, -1.4), stand("stern", { headTilt: 0.05 * Math.sin(t * 3), prop: "salute" })); helm(SMC, "smc", stand("stern", { prop: "hold" }));
      break;
    }
    case 18: { helm(SMC, "smc", stand("stern", { prop: "hold" })); for (const [k, z] of [[0, -9], [1, 7], [2, 20]] as const) P(40 + k, SOLD, "sol", Ft(24.9, TT.PAR, z), stand("stern", {}), { blob: false }); for (let i = 0; i < 6; i++) veh("cannon", "#34323e", Ft(25.2, TT.PAR, -30 + i * 11), -Math.PI / 2); break; }
    case 19: { helm(SMC, "smc", stand("stern", { prop: "hug", tilt: 0.8 * Math.sin(t * 2), headTilt: 0.03 * Math.sin(t * 1.6) })); break; }
    case 20: {
      const at = L(0, PHF, 3.75), a = q(0.56 * smooth((t - T_FACE + 0.1) / 0.8), 8);
      helm(SMC, "smc", stand(ex<Expr>(t, [0, "neutral"], [T_FACE + 0.2, "stern"]), { headTilt: -0.05 + 0.1 * smooth((t - T_FACE) / 0.6), look: 0.5 * Math.sin(t * 2.2), shade: a }));
      for (let k = 0; k < 2; k++) { const u = clamp01((t - 38.6 - k * 0.5) / 0.7); if (u > 0 && u < 1) card(out, "swt", 40, 60, (p: Pen) => p.ell(20, 34, 12, 18, "#bfe4f4", 4), near(at, 0.27, HEAD + 0.1 - 0.3 * u * u, 0.09), 0.05, 0.075); }
      break;
    }
    case 21: {
      const pl = t > T_PULL && t < T_PULL + 1.1 ? smooth((t - T_PULL) / 0.12) : 0, at = L(0, PHF, 3.75);
      helm(SMC, "smc", stand(ex<Expr>(t, [0, "stern"], [T_PULL, "angry"], [T_WHIS + 0.4, "stern"]), { gr: [0.34, 1.62 - 0.14 * pl], headTilt: -0.06 }));
      card(out, "cord", 40, 500, (p: Pen) => { p.stroke([[20, 0], [20, 480]], 20, "#2a1e22"); p.stroke([[20, 0], [20, 480]], 9, "#e8d0a0"); }, near(at, 0.33, 2.24 - 0.14 * pl, 0.05), 0.05, 1.4);
      if (t > T_WHIS - 0.06) for (let k = 0; k < 9; k++) { const u = (t - T_WHIS + 0.06) * 2.4 - k * 0.22; if (u < 0) continue; const v = u % 1, a = q(0.95 * (1 - v), 8); card(out, `stm${k % 4}${a}`, 400, 300, smokeDraw((k % 4) + 1, a, "244,246,255"), L(0.9 + 0.7 * v * Math.sin(k * 2), PHF + 4.6 + 2.3 * v, 3.2 + 0.3 * k * 0.1), 0.7 + 2.2 * v, 0.52 + 1.6 * v, { soft: true }); }
      break;
    }
    case 22: {
      P(40, SOLD, "sol", Ft(25.05, TT.PAR, 1.2), stand(ex<Expr>(t, [0, "shock"], [T_SIG + 0.1, "neutral"], [42.75, "smile"]), { prop: "salute", headTilt: 0.14, tilt: -3 })); veh("lantern", "", Ft(24.75, TT.PAR + 1.55, 2.2)); P(41, { ...SOLD, moustache: undefined, hair: "#a87a48" }, "sol2", Ft(27.4, TT.PAR, -1.2), stand("yawn", { headTilt: -0.1 }));
      veh("cannon", "#34323e", Ft(26.2, TT.PAR, -3.6), -Math.PI / 2); break;
    }
    case 23: {
      P(40, { ...SOLD, back: true, skin: "#5a3a26" } as Outfit, "solb", Ft(25.15, TT.PAR, -2.85), stand("neutral", { wave: 0.6 + 0.4 * Math.sin(t * 8), headTilt: 0.05 })); helm(SMC, "smc", stand("stern", { prop: "hold" })); guns();
      P(17, CREW(0), "c0", L(-1.2, DK, 13.8), stand("nervous", { prop: "hold" }), { blob: false }); break;
    }
    case 24: { helm(SMC, "smc", stand(ex<Expr>(t, [0, "relief"], [T_FOG - 1.2, "nervous"], [T_FOG - 0.3, "shock"]), { prop: t > 45.6 ? "salute" : "hold", headTilt: 0.08 })); P(17, CREW(0), "c0", L(0.7, PHF, 2.8), stand(ex<Expr>(t, [0, "smile"], [45.6, "shock"]), { headTilt: -0.12 }), { blob: false }); fogBank(3); break; }
    case 25: { veh("union", "", TT.UN, Math.PI / 2); P(17, { ...CREW(0), back: true, skin: "#2c2024" } as Outfit, "c0b", L(-0.6, DK, 16.6), stand("neutral", { prop: "point" }), { blob: false }); usFlag(); fogBank(2); break; }
    case 26: {
      veh("union", "", TT.UN, Math.PI / 2); usFlag(); PORTX.forEach((x, i) => { const k = smooth((t - (T_AIM - 0.15 + 0.11 * i)) / 0.25); veh("muzzle", "", Un(x, 2.12, -3.3 - 1.5 * k), Math.PI); });
      for (const [i, x] of [[0, -3.0], [1, -1.0], [2, 1.2], [3, 3.4]] as const) P(50 + i, i === 1 ? UCAP : USN(i), i === 1 ? "uc" : `u${i}`, Un(x, 3.0, -3.55), stand(ex<Expr>(t, [0, "shock"], [T_AIM + 0.1 * i, "angry"]), { prop: i % 2 ? "point" : "salute", headTilt: 0.08 * Math.sin(t * 5 + i) }), { blob: false });
      break;
    }
    case 27: {
      const u = smooth((t - (T_UP - 0.1)) / 1.5), ph = q(((t * 1.2) % 1), 10), y = lerp(3.4, 7.6, u); card(out, `fls${ph}`, 628, 460, flagDraw("sheet", ph), L(1.35, y, 20.42), 2.6, 1.9);
      const h2 = Math.sin(t * 9) * (u < 1 ? 1 : 0); P(17, CREW(0), "c0", L(-0.75, DK, 18.4), stand(ex<Expr>(t, [0, "stern"], [T_SHEET + 0.3, "relief_open"]), { gl: [-0.54, 1.5 + 0.2 * h2], gr: [-0.5, 1.02 - 0.2 * h2], tilt: 4 * h2 })); P(18, CREW(1), "c1", L(1.1, DK, 18.0), stand(ex<Expr>(t, [0, "nervous"], [T_SHEET + 0.3, "grin"]), { gl: [-0.36, 1.86 + 0.06 * h2], gr: [0.4, 1.86 - 0.06 * h2], over: false }));
      card(out, "hal", 60, 900, (p: Pen) => { p.stroke([[30, 0], [30, 890]], 24, "#2a1e22"); p.stroke([[30, 0], [30, 890]], 11, "#e8d0a0"); }, L(-0.18, 4.7, 20.2), 0.07, 5.4); veh("union", "", TT.UN, Math.PI / 2); usFlag(); break;
    }
    case 28: {
      const at = L(0, DK, 15.4), up = smooth((t - (T_GOOD - 0.3)) / 0.35), wv = 0.05 * Math.sin(t * 9); P(1, SMCN, "smcn", at, stand(ex<Expr>(t, [0, "smile"], [T_GOOD, "laugh"], [53.6, "grin"], [54.2, "laugh"]), { gr: [0.44 + wv, lerp(1.0, 1.84, up)], headTilt: 0.08 * Math.sin(t * 5) }));
      card(out, "hat", 600, 340, hatDraw, near(at, 0.6 + wv, lerp(1.1, 1.97, up), 0.16), 0.72, 0.405, { rot: -0.3 + 2 * wv }); P(17, CREW(0), "c0", L(-1.35, DK, 13.4), stand("grin", { wave: 0.6 + 0.4 * Math.sin(t * 8) })); P(18, CREW(1), "c1", L(1.7, DK, 12.7), stand("relief_open", { wave: 0.6 + 0.4 * Math.cos(t * 7) })); sheetUp(); break;
    }
    case 29: {
      guns(); P(1, SMC, "smc", L(0.05, DK, 12.75), stand(ex<Expr>(t, [0, "grin"], [T_BROUGHT + 0.7, "laugh"]), { prop: "point", headTilt: 0.08 * Math.sin(t * 6), tilt: 2 * Math.sin(t * 5) })); P(18, CREW(2), "c2", L(-2.75, DK, 13.2), stand("proud", { prop: "hug" })); sheetUp(); break;
    }
    case 30: {
      veh("union", "", TT.UN, Math.PI / 2); const lb = Math.abs(Math.sin(t * 9)); P(51, UCAP, "uc", Un(5.55, 3.0 + 0.05 * lb, -3.7), stand(ex<Expr>(t, [0, "shock"], [T_OLD + 0.15, "laugh"]), { prop: t > T_OLD + 0.15 ? "hug" : "salute", tilt: 3 * Math.sin(t * 9) }), { blob: false });
      P(50, USN(0), "u0", Un(4.8, 3.0, -3.1), stand(ex<Expr>(t, [0, "nervous"], [T_OLD + 0.3, "laugh"]), { wave: 0.6 + 0.4 * lb }), { blob: false }); P(52, USN(2), "u2", Un(6.3, 3.0, -3.1), stand(ex<Expr>(t, [0, "shock"], [T_OLD + 0.4, "grin"]), { prop: "point" }), { blob: false }); break;
    }
    case 31: {
      const j = Math.abs(Math.sin(t * 6)), hug = smooth((t - 57.7) / 0.6); P(1, SMC, "smc", L(0, DK, 15.2), stand(ex<Expr>(t, [0, "relief"], [T_HIM, "laugh"]), { prop: "hug", headTilt: 0.12 })); P(30, HAN, "han", L(lerp(1.4, 0.66, hug), DK, 15.35), stand(ex<Expr>(t, [0, "relief_open"], [58.6, "smile_closed"]), { prop: "hug", headTilt: -0.2 }));
      P(31, KID(0), "k0", L(lerp(-1.3, -0.6, hug), DK + 0.16 * j * (1 - hug * 0.5), 15.6), stand("laugh", { wave: 0.8 })); P(32, KID(1), "k1", L(1.35, DK + 0.1 * j, 16.0), stand("grin", { headTilt: 0.1 }));
      for (const [i, x, z] of [[0, -1.4, 13.6], [1, 1.9, 13.4], [2, 0.75, 12.8]] as const) P(17 + i, CREW(i), `c${i}`, L(x, DK + 0.12 * Math.abs(Math.sin(t * 6 + i)), z), stand("laugh", { wave: 0.6 + 0.4 * Math.sin(t * 8 + i) })); P(34, MAM(1), "ma1", L(-0.7, DK, 12.9), stand("relief_open", { prop: "hug" })); sheetUp(); flyers(L(0, 0, 0)[0], 9, L(0, 0, 10)[2], 4, 6, "#fdf4e8", 1);
      break;
    }
    case 32: {
      const n = 2 + Math.floor(5 * smooth((t - 60.2) / 1.2)); P(1, SMX, "smx", Rm(0, 0.28, 0, -1.05), stand(ex<Expr>(t, [0, "neutral"], [T_1500, "shock"], [61.5, "grin"]), { prop: "hold", headTilt: 0.06 * Math.sin(t * 4) })); P(60, CLERK, "clk", Rm(0, -0.68, 0, -1.25), stand("stern", { prop: t < 61.2 ? "point" : "paper", headTilt: 0.1 }));
      card(out, `bl${n}`, 600, 320, billDraw(n), Rm(0, 0.02, 0.99, 0.0), 0.7, 0.38); card(out, "tag", 700, 240, (p: Pen) => { p.poly([[14, 20], [686, 14], [690, 224], [10, 228]], "#fbf6e6", 10); label(p, "$1,500", 350, 126, 150, "#2a4a3a", "serif", 600); }, Rm(0, 0.02, 0.88, 0.34), 0.5, 0.17); card(out, "glw", 400, 400, glowDraw, Rm(0, -0.75, 2.5, -1.9), 2.1, 2.1, { soft: true });
      break;
    }
    case 33: {
      const say = t > T_VOTE ? 1 : 0; P(1, SMX, "smx", Rm(3, 0.05, 0, -1.95), stand(ex<Expr>(t, [0, "stern"], [T_VOTE, "proud"], [64.1, "laugh"], [64.6, "proud"]), { prop: "point", tilt: 2.5 * Math.sin(t * 4) * say, headTilt: 0.07 * Math.sin(t * 5) }));
      const mem: [number, number, number][] = [[-3.4, -1.75, 0], [3.4, -1.75, 1], [-2.7, -4.35, 2], [2.7, -4.35, 3], [-4.6, -4.35, 1], [4.6, -4.35, 0], [-5.4, -1.75, 3], [5.4, -1.75, 2]]; mem.forEach(([x, z, v], i) => P(62 + i, MEM(v), `me${v}`, Rm(3, x, 0.12, z), { mode: "sit", expr: ex<Expr>(t, [0, i % 2 ? "neutral" : "stern"], [T_VOTE + 0.1 * i, i % 3 ? "smile" : "shock"]), headTilt: 0.08 * Math.sin(t * 2 + i) }, { blob: false }));
      P(75, MEM(0), "me0", Rm(3, 0, 0.95, -7.2), stand("neutral", { prop: Math.sin(t * 7) > 0 ? "gavelUp" : "gavelDown" }), { blob: false }); break;
    }
    case 34: {
      const g2 = smooth((t - T_BOUGHT + 0.2) / 0.5), at = Hs(-0.5, 0.07, 9.7); P(1, SMX, "smx", at, stand(ex<Expr>(t, [0, "neutral"], [T_BOUGHT, "grin"]), { prop: "hold", headTilt: 0.08 })); P(60, CLERK, "clk", Hs(0.75, 0.07, 9.4), stand(ex<Expr>(t, [0, "neutral"], [66.6, "smile"]), { prop: "hold", headTilt: -0.08 })); const kp = near(at, lerp(0.75, 0.2, g2), lerp(0.98, 1.0, g2), 0.25); card(out, "key", 360, 160, keyDraw, [kp[0], kp[1] + 0.03 * Math.sin(t * 9), kp[2]], 0.42, 0.19, { rot: 0.5 });
      P(30, HAN, "han", Hs(0.02, 0.07, 8.1), stand("smile_closed", { prop: "hug", headTilt: 0.14 })); break;
    }
    case 35: {
      const at = Hs(0, 1.1, 2.75), on = t > 68.75; P(1, on ? { ...SMX, hat: "fedora", cap: STRAW } : SMX, on ? "smxh" : "smx", at, stand(ex<Expr>(t, [0, "proud"], [T_HIM, "smile"]), { prop: "hold", headTilt: on ? 0.08 : 0 }));
      if (!on) { const u = smooth((t - 67.7) / 0.95); card(out, "hat", 600, 340, hatDraw, near(at, 0.02 + 0.35 * (1 - u), lerp(1.0, 1.98, u) - 0.285 * smooth((t - 68.45) / 0.3), 0.22), lerp(0.86, 0.63, smooth((t - 68.45) / 0.3)), lerp(0.49, 0.36, smooth((t - 68.45) / 0.3)), { rot: 0.3 * (1 - u) }); }
      P(30, HAN, "han", Hs(0.8, 1.1, 2.4), stand("smile", { prop: "hug", headTilt: -0.1 })); const kx = -5 + 3.2 * (t - 67.2); P(31, KID(0), "k0", Hs(-0.8, 1.1, 2.7), stand("laugh", { wave: 0.6 + 0.4 * Math.sin(t * 7) })); void kx; flyers(HX, 10, HZ + 4, 4, 7, "#fdf4e8", 0.8);
      break;
    }
  }
  function sheetUp() { const ph = q(((t * 1.1) % 1), 10); card(out, `fls${ph}`, 628, 460, flagDraw("sheet", ph), L(1.35, 7.6, 20.42), 2.6, 1.9); }
  function usFlag() { const ph = q(((t * 0.9) % 1), 10); card(out, `flu${ph}`, 628, 460, flagDraw("us", ph), Un(-22.2, 8.4, 0), 3.6, 2.6); }
  function fogBank(n: number) { for (let k = 0; k < n; k++) { const a = 9 + k * 7, u = ((t * 0.05 + k * 0.37) % 1) - 0.5, F2 = new THREE.Vector3(-cam.right.z, 0, cam.right.x).negate(); card(out, `fg${k % 4}`, 800, 200, veilDraw(k % 4), [cam.pos.x + F2.x * a + cam.right.x * u * 14, 1.6 + 0.5 * k, cam.pos.z + F2.z * a + cam.right.z * u * 14], 11 + k * 3, 3.2 + 0.5 * k, { soft: true }); } }
  return out;
};
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
