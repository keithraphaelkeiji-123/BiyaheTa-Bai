// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxBurst, fxSplash, fxStars, fxCreak, fxRing, fxShadow, fxContact, fxPuff,
  Outfit, Expr, FrontOpts, SideOpts, KID, INK,
} from "./toon";
import {
  FPS, D0, SHOTS, V3, smooth, clamp01, DECK, rigTilt, STUCK, TILT0, boatPos, BOAT0, HEAD, MINE_Y, level, swirl, funnel, POP, POKE, B16P,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { modern, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
import * as TT from "./story";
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
let LNAME: "day" | "golden" = "day";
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
const SWAPS: Record<number, number[]> = { 5: [STUCK, TILT0], 6: [25.0, 26.0] };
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
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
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

// ---------------- our cast ----------------
const CREW: Outfit[] = [
  { cut: "overall", jacket: "#f07a2a", pants: "#3a4a6a", boots: "#4a3020", hat: "cap", cap: "#f2c531", look: { hat: "helm", hb: "#c89a1a" } },
  { cut: "overall", jacket: "#e8632d", pants: "#3a4a6a", boots: "#4a3020", hat: "cap", cap: "#f2c531", look: { hat: "helm", hb: "#c89a1a" }, moustache: "#5a3b2a", build: "stout" },
  { cut: "overall", jacket: "#f39a3a", pants: "#2f3a52", boots: "#4a3020", hat: "cap", cap: "#f2c531", look: { hat: "helm", hb: "#c89a1a" } },
] as unknown as Outfit[];
const FISHER: Outfit = { cut: "shirt", jacket: "#3f8f5a", pants: "#6a4a2e", boots: "#4a3020", hat: "cap", cap: "#d2453c", moustache: "#6a4426", build: "stout" };
const NEPHEW: Outfit = { ...KID, cut: "tee", jacket: "#f2c94c", cap: "#3b7fd0" };
const MINERS: Outfit[] = [0, 1, 2, 3].map((v) => ({ cut: "overall", jacket: ["#5b6f8e", "#6b5a8e", "#4f7f86", "#7a6a5a"][v], pants: "#3b3f52", boots: "#3a2a20", hat: "cap", cap: "#f4f1e8", look: { hat: "helm", hb: "#c8c0da" },
  skin: ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"][v], moustache: v === 2 ? "#4a3020" : undefined }) as Outfit);

const rot = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/** a point on the rig platform (local x, local height above the deck, z) in world space, with the tilt */
export const rigPt = (x: number, h: number, z: number, tau: number): V3 => { const a = rigTilt(tau), [wx, wy] = rot(x, DECK + h, a); return [wx, wy, z]; };

const sinkY = (tau: number, x: number, z: number) => Math.max(level(tau), -99) - funnel(tau, Math.hypot(x, z));

/** crew on the rig deck: working, stuck (nervous), tilt (shock), then jumping into the lake (21.4 s) */
const crew = (cam: CamInfo, t: number, tau: number, out: Stage) => {
  const spots: [number, number][] = [[-3.2, -1.4], [-1.6, -3.4], [1.2, -2.3]];
  spots.forEach(([lx, lz], i) => {
    const who: Who = { i: 10 + i, o: CREW[i], okey: `crew${i}` };
    const jt = 21.4 + i * 0.22; // jump start
    const a = rigTilt(tau);
    let expr: Expr = tau < STUCK - LEAD ? (["grin", "neutral", "smile"] as Expr[])[i] : tau < TILT0 - LEAD ? "nervous" : "shock";
    let [x, y, z] = rigPt(lx, 0, lz, tau);
    let mode: FrontOpts["mode"] = "stand", tilt = (a * 180) / Math.PI * 0.6;
    if (tau >= jt) {
      const u = tau - jt, vx = -2.2 - i * 0.4, vy = 3.6;
      x = x + vx * Math.min(u, 1.2); z = z - 1.6 * Math.min(u, 1.2);
      y = Math.max(-0.6, y + vy * u - 4.9 * u * u);
      mode = y > -0.55 ? "fall" : "sit"; tilt = mode === "fall" ? 25 * Math.sin(u * 4 + i) : 0;
      if (y <= -0.55) {
        const land = jt + (vy + Math.sqrt(vy * vy + 4 * 4.9 * (DECK + 0.6))) / 9.8, su = (tau - land) / 0.9;
        if (su >= 0 && su < 1) out.fx.push({ key: `splash${q(su, 30)}`, cw: 800, ch: 800, draw: (p) => fxSplash(p, q(su, 30)), x, y: 1.1, z, w: 3, h: 3 });
        y = -0.6 + 0.04 * Math.sin(t * 2.2 + i);
      }
    }
    const fo: FrontOpts = { mode, expr, blink: lidAt(t, 10 + i, SWAPS[5]), tilt, look: tau > TILT0 && tau < jt ? -1 : 0, prop: i === 1 && tau < STUCK ? ["hammer", q(((tau * 1.3) % 1) < 0.15 ? 1 : 0.2, 10)] : null };
    out.places.push(person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}));
    if (mode === "stand") blob(out, x, y, z);
  });
  // the drill straining: creaks while stuck, a burst on "stuck"
  if (tau > STUCK - 0.1 && tau < 21.5) creak(t, [rigPt(0.5, 2.6, 0.2, tau), rigPt(-0.6, 1.4, -0.3, tau)], out, 0.7);
  if (tau >= STUCK && tau < STUCK + 0.3) { const u = (tau - STUCK) / 0.3; const [x, y, z] = rigPt(0, 0.6, 0, tau); out.fx.push({ key: `burst${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(u, 30)), x, y, z: z - 0.4, w: 1.6, h: 1.6 }); }
};
const creak = (t: number, pts: V3[], out: Stage, size = 0.8) =>
  pts.forEach(([x, y, z], i) => { const u = q((t * 1.3 + i * 0.37) % 1, 30); out.fx.push({ key: `creak${u}`, cw: 300, ch: 300, draw: (p) => fxCreak(p, u), x, y, z, w: size, h: size, rot: i * 0.6 - 0.6 }); });

/** the fisherman and his nephew in the boat */
export const boatAt = (tau: number, id: number): V3 => (id === 16 ? B16P : id >= 15 ? [BOAT0[0] * 0.8, 0, BOAT0[2] * 0.8] : boatPos(tau));
export const boatY = (tau: number, id: number) => {
  const p = boatAt(tau, id), lv = level(tau);
  return lv < -50 ? -2.2 : lv - funnel(tau, Math.hypot(p[0], p[2])) + 0.05 * Math.sin(tau * 1.7);
};
const fishermen = (cam: CamInfo, t: number, tau: number, id: number, out: Stage) => {
  const p = boatAt(tau, id), y = boatY(tau, id) + 0.32;
  const L = LEAD;
  let e1: Expr = "smile", e2: Expr = "grin";
  if (id === 6) { e1 = tau < 25.0 - L ? "smile" : tau < 26.0 - L ? "nervous" : "shock"; e2 = tau < 26.0 - L ? "grin" : "shock"; }
  if (id === 7) { e1 = "shock"; e2 = "shock"; }
  if (id === 8) { e1 = "dazed"; e2 = "dazed"; }
  if (id === 15) { e1 = tau < POP[0] - L ? "neutral" : "shock"; e2 = tau < POP[0] - L ? "smile" : "laugh"; }
  if (id === 16) { e1 = tau < 65.9 - L ? "lick" : "pained"; e2 = tau < 66.3 - L ? "smile" : "laugh"; }
  const fo1: FrontOpts = { mode: "sit", expr: e1, blink: lidAt(t, 30, SWAPS[6]), prop: id === 16 || id === 8 ? null : "rod" as unknown as FrontOpts["prop"] };
  const fo2: FrontOpts = { mode: "sit", expr: e2, blink: lidAt(t, 31, SWAPS[6]), look: id === 6 && tau > 26 ? 1 : 0 };
  out.places.push(person(cam, { i: 30, o: FISHER, okey: "fisher" }, p[0] - 0.55, y, p[2] + 0.1, { side: false, mirror: false }, fo1, {}));
  out.places.push(person(cam, { i: 31, o: NEPHEW, okey: "nephew" }, p[0] + 0.6, y + 0.02, p[2] - 0.1, { side: false, mirror: false }, fo2, {}, 0.74));
  if (id === 16 && tau > 65.3 && tau < 66.6) { // a spray of salty sputter
    const u = clamp01((tau - 65.95) / 0.5);
    if (u > 0 && u < 1) out.fx.push({ key: `puff${q(u, 30)}`, cw: 300, ch: 300, draw: (pp) => fxPuff(pp, q(u, 30)), x: p[0] - 0.75, y: y + 1.6, z: p[2] - 0.45, w: 0.6, h: 0.6 });
  }
};

/** a mine cart full of salt, 560 x 420, and a lamp on a hook, 160 x 260 */
const cart = (p: Pen) => { for (const [x, y, r] of [[120, 120, 70], [230, 84, 88], [350, 96, 84], [450, 130, 62]]) p.ell(x, y, r, r * 0.8, "#fffaf0", 12); p.poly([[30, 130], [530, 130], [470, 340], [90, 340]], "#a8542c", 14); p.poly([[30, 130], [530, 130], [522, 168], [40, 168]], "#d87a3c", 9); p.poly([[60, 190], [180, 190], [196, 322], [112, 322]], "#8a3f22", 0); for (const x of [160, 400]) { p.ell(x, 356, 52, 52, "#4a4a5c", 12); p.ell(x, 356, 16, 16, "#c8ccd8", 6); } };
const lamp = (p: Pen) => { p.stroke([[80, 0], [80, 50]], 9, "#3a3448"); p.poly([[40, 60], [120, 60], [132, 96], [28, 96]], "#e8b83a", 10); p.poly([[42, 96], [118, 96], [112, 206], [48, 206]], "#fff3b0", 10); p.ell(80, 156, 18, 32, "#ff9a2a", 0); p.ell(80, 164, 9, 18, "#fff8d8", 0); p.poly([[34, 206], [126, 206], [126, 232], [34, 232]], "#e8b83a", 10); };
/** miners swinging picks in the salt mine */
const miners = (cam: CamInfo, t: number, out: Stage) => {
  out.fx.push({ key: "cart", cw: 560, ch: 420, draw: cart, x: -0.35 + 0.02 * Math.sin(t * 9), y: MINE_Y + 0.72, z: 4.6, w: 1.9, h: 1.43 });
  for (const [k, x] of [[0, -2.9], [1, 2.6]] as const) out.fx.push({ key: "lamp", cw: 160, ch: 260, draw: lamp, x, y: MINE_Y + 3.0, z: 4.7, w: 0.5, h: 0.81, rot: 0.06 * Math.sin(t * 1.7 + k * 2) });
  const spots: [number, number][] = [[-1.7, 1.2], [1.1, 2.4], [3.4, 0.4], [-4.0, 3.4]];
  spots.forEach(([x, z], i) => {
    const ph = (t * 1.25 + i * 0.31) % 1, k = ph < 0.55 ? 0.2 * (ph / 0.55) : ph < 0.62 ? 0 : 1; // raise, hold, 1-frame strike
    const fo: FrontOpts = { mode: "stand", expr: (["stern", "grin", "neutral", "smile_closed"] as Expr[])[i], prop: ["pick", q(k, 10)] as unknown as FrontOpts["prop"], blink: lidAt(t, 50 + i), facing: i % 2 ? 1 : -1 };
    out.places.push(person(cam, { i: 50 + i, o: MINERS[i], okey: `miner${i}` }, x, MINE_Y, z, { side: false, mirror: false }, fo, {}));
    blob(out, x, MINE_Y, z);
    if (k === 1 && ph < 0.72) { const u = (ph - 0.62) / 0.1; out.fx.push({ key: `puff${q(u, 20)}`, cw: 300, ch: 300, draw: (pp) => fxPuff(pp, q(u, 20)), x: x + 0.6 * (i % 2 ? 1 : -1), y: MINE_Y + 0.4, z: z - 0.3, w: 0.8, h: 0.8 }); }
  });
};

/** miners running out of the headframe door and cheering */
const runners = (cam: CamInfo, t: number, out: Stage) => {
  for (let i = 0; i < 7; i++) {
    const t0 = 37.9 + i * 0.22, u = Math.max(0, t - t0), dist = Math.min(u * 3.2, 7 + (i % 3) * 1.4);
    const x = HEAD[0] + (i - 3) * 1.15 + (hh(i, 3) - 0.5) * 0.6, z = HEAD[2] - 1.5 - dist, gy = 14 + D0;
    const running = u * 3.2 < 7 + (i % 3) * 1.4;
    const expr: Expr = running ? "shock" : (["relief_open", "laugh", "relief", "grin"] as Expr[])[i % 4];
    const fo: FrontOpts = { mode: running ? "march" : "stand", phase: q((u * 1.4) % 1, 30), expr, blink: lidAt(t, 60 + i), wave: running ? undefined : q(Math.sin(t * 8 + i), 20) };
    out.places.push(person(cam, { i: 60 + i, o: MINERS[i % 4], okey: `miner${i % 4}` }, x, gy, z, { side: false, mirror: false }, fo, {}));
    blob(out, x, gy, z);
  }
};

/** floating hard hats in the flooded tunnel */
const hats = (t: number, out: Stage) => {
  for (let i = 0; i < 3; i++) {
    const x = -2 + i * 2.6 + 0.3 * Math.sin(t * 0.7 + i), z = -1 + i * 1.8, y = MINE_Y + 2.2 + 0.05 * Math.sin(t * 2 + i);
    out.fx.push({ key: "hat", cw: 200, ch: 140, draw: hatAlone, x, y: y + 0.12, z, w: 0.5, h: 0.35, rot: 0.3 * Math.sin(t + i) });
    const u = q(((t * 0.5 + i * 0.3) % 1), 30);
    out.fx.push({ key: `ring${u}`, cw: 600, ch: 600, draw: (p) => fxRing(p, u), x, y: y + 0.02, z, w: 1.4, h: 1.4, flat: true });
  }
};
const hatAlone = (p: Pen) => { p.ell(100, 100, 62, 30, "#f4f1e8", 8, 180, 360); p.ell(100, 100, 92, 14, "#e6e1d2", 8); p.ell(100, 70, 12, 10, "#ffe58a", 5); };

/** barges popping back up: a splash and the barge rising (world.ts moves the hull) */
const pops = (tau: number, out: Stage, at: (k: number) => V3) =>
  POP.forEach((tp, k) => {
    const u = (tau - tp) / 1.0;
    if (u >= 0 && u < 1) { const [x, , z] = at(k); out.fx.push({ key: `splash${q(u, 30)}`, cw: 800, ch: 800, draw: (p) => fxSplash(p, q(u, 30)), x, y: 3.3, z, w: 9, h: 9 }); }
  });
export const POP_AT: V3[] = [[6, 0, 12], [16, 0, 2], [26, 0, 16]];

/** everything with a face in shot `id` at time t */
const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], tau = s.tau(t);
  LNAME = s.light;
  findSun(cam, SUN);
  if (id === 1 || id === 5) crew(cam, t, tau, out);
  if (id === 3 || id === 6 || id === 7 || id === 8 || id === 15 || id === 16) fishermen(cam, t, tau, id, out);
  if (id === 4 || (id === 11 && t < POKE)) miners(cam, t, out);
  if (id === 9) runners(cam, t, out);
  if (id === 10) hats(t, out);
  if (id === 15) pops(tau, out, (k) => POP_AT[k]);
  // whirlpool foam rings
  if (swirl(tau) > 0.05 && s.set === "lake") for (let i = 0; i < 6; i++) {
    const u = q(((t * 0.6 + i / 6) % 1), 30), r = 26 * (1 - u) + 4, a = t * 2.2 + i * 1.05;
    out.fx.push({ key: `ring${u}`, cw: 600, ch: 600, draw: (p) => fxRing(p, u), x: r * Math.cos(a), y: sinkY(tau, r * Math.cos(a), r * Math.sin(a)) + 0.1, z: r * Math.sin(a), w: 6, h: 6, flat: true });
  }
  void INK; void fxStars; void bodySide; void bodyFront; void fxShadow; void smooth;
  return out;
};
export { FPS };
modern();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: {}, twoHand: undefined, Pen });
