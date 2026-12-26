// Max as Casimir Zeglen, the priest with the silk vest (Chicago, 1897). Same face pieces and acting engine as always: eyes first, head
// 7 frames later, body last, a blink every 3 to 4 s, never a frozen pose, straight arms (arms.ts).
import { bent } from "../../arms";
import { Pen } from "./toon";
import { MC, MaxExpr } from "../../max";
import { act, clamp, ease, back, mix, paintHead } from "../../max_act";
import { bow, elbow, hand, wrap, P2, Pose, INKH } from "./hands";
const PenAny = (p: Pen) => p as unknown as Parameters<typeof paintHead>[0];
export const N = 2046;
const COAT = "#5d5088", COAT2 = "#40345f", SILK = "#ffc81a", SILK2 = "#e09a1c", CREAM = "#fff3de", LEG = "#372c52", LEG2 = "#2c2145", HATC = "#372c52", BOOT = "#1e1226", STEEL = "#c8c0da";
const BLINKS = Array.from({ length: 20 }, (_, i) => 32 + i * 103 + (i % 3) * 8);
const EX: [number, MaxExpr][] = [[0, "suspicious"], [24, "happy"], [59, "angry"], [92, "happy"], [113, "neutral"], [134, "happy"], [450, "sad"], [515, "sad"], [540, "neutral"], [574, "happy"], [606, "angry"], [636, "scared"], [662, "angry"], [698, "suspicious"], [722, "happy"], [742, "scared"], [758, "suspicious"], [780, "scared"], [797, "sad"], [826, "angry"], [1122, "angry"], [1164, "happy"], [1186, "happy"], [1222, "scared"], [1238, "suspicious"], [1262, "happy"], [1282, "happy"], [1316, "neutral"], [1332, "suspicious"], [1345, "angry"], [1378, "happy"], [1390, "scared"], [1402, "neutral"], [1534, "scared"], [1564, "scared"], [1598, "suspicious"], [1616, "neutral"], [1632, "scared"], [1650, "neutral"], [1658, "happy"], [1737, "happy"], [1902, "happy"], [1947, "neutral"], [1966, "happy"], [1984, "suspicious"], [2001, "happy"], [2028, "suspicious"]];
const LOOKS: [number, P2][] = [[0, [0.9, 0]], [14, [0, 0.8]], [26, [0.9, 0]], [44, [0, 0]], [59, [0, 0]], [76, [0, 0.8]], [94, [0, 0]], [113, [-0.8, -0.2]], [126, [0, 0]], [140, [0, -0.9]], [152, [0, 0]], [450, [0, 0.9]], [480, [0, 0]], [494, [-0.6, 0.7]], [515, [0.7, 0.3]], [530, [0, 0]], [552, [-0.7, -0.4]], [574, [0, 0.8]], [590, [0.8, 0]], [612, [0, 0.9]], [638, [0.9, 0]], [650, [0, 0]], [662, [0.7, 0.6]], [684, [0, 0.8]], [700, [0, 0]], [722, [0, 0.8]], [742, [0.7, 0.9]], [758, [0, 0]], [772, [-0.8, 0.9]], [797, [0, 0]], [826, [0.4, 0]], [1122, [0.6, 0.8]], [1150, [0, 0]], [1164, [0.6, 0.8]], [1186, [0.7, -0.3]], [1210, [0.6, -0.9]], [1230, [0, 0]], [1238, [0.7, 0.2]], [1262, [0, 0]], [1282, [-0.8, 0]], [1300, [0.8, 0]], [1318, [0, 0]], [1334, [0, 0.8]], [1345, [0, 0.8]], [1378, [0, 0]], [1392, [0.9, 0]], [1534, [0, 0]], [1564, [0, 0]], [1590, [0, 0.9]], [1620, [0, 0]], [1632, [0, 0]], [1642, [0, 0.9]], [1656, [0, 0]], [1672, [0.8, 0]], [1737, [-0.8, 0]], [1764, [-0.3, 0.3]], [1790, [0, 0]], [1902, [0, 0]], [1920, [-0.7, 0]], [1934, [0, 0]], [1947, [0, -1]], [1972, [0, 0.8]], [1990, [0, 0]], [2001, [0, 0.8]], [2014, [0, 0]], [2028, [0.8, 0]], [2038, [0, 0]]];
const step = <T,>(K: [number, T][], f: number) => { let v = K[0][1]; for (const [a, x] of K) if (f >= a) v = x; return v; };
const A = act(N, (f) => step(LOOKS, f), BLINKS);
export const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
export const actedAt = (f: number) => A[clamp(f, 0, N - 1)];

export type HoldItem = "needle" | "candle" | "hat" | "bullet" | "ruler" | "moss" | "tie";
export type MaxO = {
  mode?: "stand" | "walk" | "sit" | "rock"; L: P2; R: P2; lp?: Pose; rp?: Pose; ld?: number; rd?: number;
  hl?: HoldItem; hr?: HoldItem; phase?: number; hat?: boolean; /** the silk vest over the cassock; bul = bullets stuck in it; on = 0..1 how far it has been pulled down */ vest?: boolean; bul?: number; /** a breastplate under the coat */ steel?: boolean; /** a red silk necktie */ tie?: boolean; vk?: "silk" | "moss" | "hair" | "shav"; lean?: number; hop?: number; cold?: number; noLegs?: boolean; noArms?: boolean; k?: number;
};
/** his flat round priest's hat with a red ribbon. turn = the head's turn, up = how far it has jumped */
export const hatD = (p: Pen, turn: number, up = 0, tilt = 0) => { const g = p.g, dx = turn * 14; g.save(); g.translate(300 + dx, 236 - up); g.rotate(tilt); g.translate(-300, -236);
  p.poly([[212, 226], [208, 160], ...bow([208, 160], [300, 86], [392, 160]), [388, 226]], HATC, 15); p.poly([[218, 220], [216, 166], [256, 142], [252, 220]], "#241a3a", 0); p.poly([[211, 190], [389, 190], [388, 224], [212, 224]], "#d9352c", 8);
  p.poly([...bow([112, 220], [300, 266], [488, 220]), ...bow([490, 240], [300, 300], [110, 240])], HATC, 14); g.restore(); };
/** how far the cap has jumped off the head at frame f: a hop when he gets scared, a little lag at every change of face */
export const capUp = (f: number) => { const { e, age, first } = exprAt(f); if (first) return 0; const u = clamp(age / 12), h = e === "scared" ? 46 : 12; return h * Math.sin(u * Math.PI) * (1 - 0.3 * u); };
const sleeve = (p: Pen, sh: P2, ha: P2, lit: string, sd: number) => { const out = Math.sign(sh[0] - 300) || -sd, ea = elbow(sh, ha, 215, 1), eb = elbow(sh, ha, 215, -1), sc = (e: P2) => e[1] + out * e[0] * 0.8, el = sc(ea) > sc(eb) ? ea : eb, pts = bent(sh, el, ha); p.stroke(pts, 66, INKH); p.stroke(pts, 40, lit); const q = pts[pts.length - 3]; return Math.atan2(ha[1] - q[1], ha[0] - q[0]); };

/** things in one hand: drawn before the fingers close over them */
const item = (p: Pen, it: HoldItem, [x, y]: P2, sd: number, f: number) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(sd, 1);
  if (it === "needle") { p.stroke([[-40, 60], [70, -110]], 17, INKH); p.stroke([[-38, 57], [68, -107]], 7, STEEL); }
  if (it === "candle") { p.poly([[-20, 40], [20, 40], [18, -90], [-18, -90]], CREAM, 12); p.poly([[-4, -170 + 7 * Math.sin(f * 0.7)], [22, -122], [0, -96], [-22, -122]], SILK, 10); p.poly([[-52, 34], [52, 34], [40, 58], [-40, 58]], SILK2, 11); }
  if (it === "bullet") { p.poly([[-22, 20], [22, 20], [22, -30], ...bow([22, -30], [0, -84], [-22, -30])], SILK2, 12); p.stroke([[-20, 2], [20, 2]], 6); }
  if (it === "ruler") { p.poly([[-24, 60], [24, 60], [24, -170], [-24, -170]], "#c98a5c", 12); for (let i = 0; i < 7; i++) p.stroke([[24, -150 + i * 30], [i % 2 ? 4 : -6, -150 + i * 30]], 6); }
  if (it === "moss") { for (const [a, b, r] of [[-20, -10, 34], [24, -24, 38], [4, -52, 32]]) p.ell(a, b, r, r * 0.8, "#5f9e52", 12); p.ell(4, -26, 40, 26, "#5f9e52", 0); }
  if (it === "tie") p.poly([[-22, -30], [22, -30], [34, 130], [0, 176], [-34, 130]], "#d9352c", 12);
  if (it === "hat") { g.translate(-300, -230); hatD(p, 0); }
  g.restore();
};
/** the look of a test vest's cloth, clipped to its shape */
export const cloth = (p: Pen, k: string, x0: number, y0: number, x1: number, y1: number) => { const g = p.g, h = (i: number, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); }, W = x1 - x0, H = y1 - y0; g.lineCap = "round";
  if (k === "silk") { for (let i = -6; i < 9; i++) { p.stroke([[x0 + (i * W) / 6, y0], [x0 + (i * W) / 6 + H, y1]], 5, SILK2); p.stroke([[x1 - (i * W) / 6, y0], [x1 - (i * W) / 6 - H, y1]], 5, SILK2); } p.stroke([[x1 - W * 0.2, y0 + H * 0.12], [x1 - W * 0.17, y0 + H * 0.5]], 13, "#fff3de"); }
  if (k === "shav") for (let i = 0; i < 46; i++) { const x = x0 + h(i) * W, y = y0 + h(i, 1) * H, a = h(i, 2) * 6; p.stroke([[x, y], [x + 16 * Math.cos(a), y + 16 * Math.sin(a)], [x + 26 * Math.cos(a + 1.6), y + 26 * Math.sin(a + 1.6)]], 8, i % 2 ? "#7a7098" : "#fff3de"); }
  if (k === "moss") for (let i = 0; i < 40; i++) p.ell(x0 + h(i) * W, y0 + h(i, 1) * H, 17 + 13 * h(i, 2), 14, ["#4a8f45", "#84ba5c", "#3f7a3c"][i % 3], 0);
  if (k === "hair") for (let i = 0; i < 70; i++) { const x = x0 + h(i) * W, y = y0 + h(i, 1) * H; p.stroke([[x, y], [x + 10 * (h(i, 2) - 0.5), y + 34]], 7, ["#6e3426", "#c98a5c", "#4e2a20"][i % 3]); } };
export const VCOL: Record<string, string> = { silk: SILK, shav: "#a89fc0", moss: "#5f9e52", hair: "#a4532c" };
export const SOLE = 900, SITY = 728;
export const drawMax = (p: Pen, f: number, o: MaxO) => {
  const g = p.g, a = actedAt(f), { e, age, first } = exprAt(f), pop = first ? 0 : Math.exp(-age / 4.5) * Math.cos(age * 0.85), mode = o.mode ?? "stand", seated = mode === "sit" || mode === "rock";
   const shiver = (o.cold ?? 0) * 3 * Math.sin(f * 2.6), shake = (e === "scared" ? 3 * Math.sin(f * 2.4) : e === "angry" ? 1.6 * Math.sin(f * 2.1) : 0) + shiver;
  const soon = EX.some(([s]) => s > 0 && f >= s - 3 && f < s) ? 1 : 0, breath = Math.sin(f / 12), sway = Math.sin(f / 23) + 0.4 * Math.sin(f / 9.5);
  const walk = mode === "walk" ? (o.phase ?? 0) * Math.PI * 2 : 0, bob = mode === "walk" ? -10 * Math.abs(Math.sin(walk)) : 0;
  const sq = 0.09 * soon + 0.07 * a.blink - 0.13 * pop + (e === "sad" ? 0.05 : 0), duck = (e === "suspicious" ? 9 : e === "angry" ? 10 : e === "sad" ? 22 : 0) * ease(age / 8);
  const lean = a.lean * 20 + sway * (seated ? 4 : 7) + (o.lean ?? 0), up = bob - (o.hop ?? 0), sh = (sd: number): P2 => [300 + sd * 56 + lean * 0.8, 458 + up + breath * 3 + shiver];
  // legs
  if (!o.noLegs) {
    if (seated) { const kn = 5 * Math.sin(f / 17), tap = Math.max(0, Math.sin(f * 0.42)) * 10; for (const sd of [-1, 1]) { const c = sd < 0 ? LEG2 : LEG, k: P2 = [300 + sd * 112, 622 + sd * kn], leg: P2[] = [[300 + sd * 42, 640], k, [300 + sd * 96, 700]]; p.stroke(leg, 74, INKH); p.stroke(leg, 48, c); }
      for (const sd of [-1, 1]) { const x = 300 + sd * 96, t2 = sd > 0 ? tap : 0, S: P2[] = [[x - 26, 688], [x + 26, 688], [x + sd * 52, 706 - t2], [x + sd * 54, 728 - t2], [x - sd * 30, 728]]; p.poly(S, BOOT, 13); p.stroke([[x - sd * 26, 719], [x + sd * 48, 719 - t2]], 7, MC.cream); } }
    else for (const sd of [-1, 1]) { const ph = walk + (sd > 0 ? Math.PI : 0), lift = mode === "walk" ? Math.max(0, Math.sin(ph)) * 40 : (o.hop ?? 0) * 0.8, fx = 300 + sd * 34 + (mode === "walk" ? Math.cos(ph) * 10 : 0), hip: P2 = [300 + sd * 32 + lean * 0.5, 636 + up], ft: P2 = [fx, 856 - lift], kn: P2 = [(hip[0] + ft[0]) / 2 + sd * (4 + lift * 0.4) - (sd > 0 ? sway * 3 : 0), (hip[1] + ft[1]) / 2]; const c = sd < 0 ? LEG2 : LEG; p.stroke([hip, kn, ft], 70, INKH); p.stroke([hip, kn, ft], 44, c); p.stroke([kn, ft], 62, BOOT);
      const y = ft[1], S: P2[] = [[fx - 26, y - 14], [fx + 26, y - 14], [fx + sd * 46, y + 18], [fx + sd * 48, y + 44], [fx - sd * 30, y + 44]]; p.poly(S, BOOT, 13); p.stroke([[fx - sd * 26, y + 34], [fx + sd * 42, y + 34]], 7, MC.cream); }
  }
  // body: a long buttoned cassock with a white collar; the silk vest goes over it
  g.save(); g.translate(300, 676 + up); g.transform(1 + sq * 0.3 + breath * 0.008, 0, -lean / 250, 1 - sq * 0.25 + breath * 0.012, 0, 0); g.translate(-300, -676);
  const T: P2[] = [...bow([250, 410], [222, 420], [222, 480]), ...bow([220, 590], [214, 672], [300, 678]), ...bow([386, 672], [380, 590], [378, 480]), ...bow([378, 420], [350, 410], [350, 408])];
  if (!seated) { const sw = 6 * Math.sin(f / 16) + (mode === "walk" ? 14 * Math.sin(walk) : 0), K: P2[] = [[222, 580], [378, 580], [400 + sw * 0.5, 700], [424 + sw, 800], ...bow([424 + sw, 800], [300 + sw, 826], [176 + sw, 800]), [200 + sw * 0.5, 700]]; p.poly(K, COAT, 0); p.clip(K, () => { p.poly([[160, 560], [262, 560], [250 + sw, 840], [150, 840]], COAT2, 0); p.stroke([[334, 640], [352 + sw, 820]], 7, COAT2); }); p.poly(K, null, 15); }
  p.poly(T, COAT, 0); p.clip(T, () => { p.poly([[180, 380], [256, 380], [246, 520], [250, 700], [180, 700]], COAT2, 0); p.stroke([[300, 430], [300, 690]], 6); for (const y of [480, 520, 560, 600, 640]) p.ell(312, y, 6, 6, CREAM, 4); });
  p.poly(T, null, 15); p.poly([[256, 402], [344, 402], [350, 432], ...bow([350, 432], [300, 452], [250, 432])], CREAM, 9); p.poly([[284, 408], [316, 408], [318, 440], [282, 440]], "#ffffff", 5);
  if (o.steel) { const B: P2[] = [[222, 440], ...bow([222, 440], [300, 414], [378, 440]), ...bow([430, 540], [430, 680], [300, 700]), ...bow([300, 700], [170, 680], [170, 540])]; p.poly(B, STEEL, 15); p.clip(B, () => { p.poly([[160, 400], [230, 400], [214, 560], [250, 720], [160, 720]], "#8d83a8", 0); p.stroke([[370, 480], [396, 590]], 13, "#ffffff"); p.stroke([[300, 430], [300, 700]], 7); }); for (const s of [-1, 1]) for (const y of [470, 640]) p.ell(300 + s * 84, y, 9, 9, "#8d83a8", 5); for (const s of [-1, 1]) p.poly([[300 + s * 62, 408], [300 + s * 92, 430], [300 + s * 142, 560], [300 + s * 110, 712], [300 + s * 82, 712], [300 + s * 104, 560]], s > 0 ? COAT : COAT2, 13); }
  if (o.vest) { const vk = o.vk ?? "silk", c = VCOL[vk], B: P2[] = [[236, 420], [262, 404], ...bow([262, 440], [300, 486], [338, 440]), [338, 404], [364, 420], ...bow([366, 480], [372, 512], [392, 520]), [398, 672], ...bow([398, 672], [300, 706], [202, 672]), [208, 520], ...bow([208, 520], [228, 512], [234, 480])]; p.poly(B, c, 0); p.clip(B, () => cloth(p, vk, 200, 400, 400, 700)); p.poly(B, null, 16); if (vk === "silk") { p.stroke([...bow([204, 664], [300, 694], [396, 664])], 12, "#d9352c"); for (const s of [-1, 1]) p.poly([[300 + s * 100, 556], [300 + s * 122, 548], [300 + s * 122, 604], [300 + s * 100, 598]], "#d9352c", 8); } if (vk === "hair") p.stroke(Array.from({ length: 25 }, (_, i): P2 => [204 + i * 8, i % 2 ? 712 : 676]), 9, "#6e3426");
    for (let i = 0; i < (o.bul ?? 0); i++) { const [x, y] = ([[262, 540], [330, 566], [290, 610]] as P2[])[i]; for (let j = 0; j < 7; j++) { const an = j * 0.9; p.stroke([[x + 20 * Math.cos(an), y + 20 * Math.sin(an)], [x + 32 * Math.cos(an), y + 32 * Math.sin(an)]], 5); } p.ell(x, y, 17, 17, "#7a7098", 10); p.ell(x + 4, y - 5, 5, 5, "#ffffff", 0); } }
  if (o.tie) { const s1 = 8 * Math.sin(f / 5); p.poly([[284, 446], [316, 446], [336 + s1, 610], [302 + s1, 650], [268 + s1, 610]], "#d9352c", 13); p.poly([[276, 420], [324, 420], [314, 452], [286, 452]], "#a8242c", 11); for (let i = 0; i < 3; i++) p.stroke([[286 + s1 * 0.3 * i, 520 + 36 * i], [318 + s1 * 0.3 * i, 500 + 36 * i]], 8, SILK); }
  g.restore();
  // head
  const t = clamp(a.head[0], -1.15, 1.15), hx = lean + t * 4 + shake, hy = up + duck + breath * 3.4 + a.head[1] * 9 + 14 * soon + 30 * sq;
  p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 66, INKH); p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 40, MC.skin2);
  const head = () => { g.save(); g.translate(300 + hx, 402 + hy); g.rotate(t * 0.13 + (e === "sad" ? 0.09 : 0) + shake * 0.006 + sway * 0.012); g.scale(1 + sq, 1 - sq); g.translate(-300, -402);
    const hair = o.hat !== false ? 13 : (e === "scared" ? -46 : e === "sad" ? 20 : e === "angry" ? -10 : 0) * ease(age / 5) + 5 * Math.sin(f / 7); paintHead(PenAny(p), a, { e, age, first, hair, cross: 0, say: null }); if (o.hat !== false) hatD(p, t, capUp(f), -0.05 * t + 0.03 * Math.sin(f / 9));
    g.restore(); };
  head();
  if ((o.cold ?? 0) > 0.5) for (let i = 0; i < 3; i++) { const u = ((f / 26 + i / 3) % 1 + 1) % 1; g.globalAlpha = 0.75 * Math.sin(u * Math.PI); p.ell(300 + hx + 40 + 70 * u, 372 + hy - 30 * u, 14 + 24 * u, 11 + 18 * u, "#ffffff", 0); g.globalAlpha = 1; }
  // arms: the hands drift a little, so nothing is ever frozen
  const dr = (h: P2, s: number): P2 => [h[0] + 3 * Math.sin(f / 11 + s) + shiver, h[1] + up * 0.6 + 4 * Math.sin(f / 14 + s * 2) + breath * 2], L = dr(o.L, 0), R = dr(o.R, 2);
  for (const [h, sd, pose, dir, it, lit] of [[L, -1, o.lp ?? "fist", o.ld, o.hl, COAT2], [R, 1, o.rp ?? "fist", o.rd, o.hr, COAT]] as const) {
    if (o.noArms) continue; if (it) { // the palm comes from his side, the fingers close over the thing
      const pa: P2 = [h[0] - sd * -16, h[1] + 4];
      sleeve(p, sh(sd), pa, lit, -sd); p.stroke([[pa[0] + sd * 8, pa[1] - 18], [pa[0] + sd * 8, pa[1] + 20]], 30, INKH); p.stroke([[pa[0] + sd * 8, pa[1] - 16], [pa[0] + sd * 8, pa[1] + 18]], 13, CREAM);
      item(p, it, h, sd, f); wrap(p, h[0], h[1], sd, 1, MC.skin);
    } else { const d = sleeve(p, sh(sd), h, lit, -sd); hand(p, h, dir ?? (pose === "open" ? (h[1] < 470 ? -1.57 + sd * 0.25 : d) : d), 1, pose, MC.skin, pose === "fist" ? sd : -sd, CREAM); }
  }
};
/** a hand-to-hand key list for a shot: [frame, left, right], each reached with a small overshoot in 8 frames */
export const hk = (f: number, K: [number, P2, P2, number?][]): [P2, P2] => { let k = 0; while (k < K.length - 1 && f >= K[k + 1][0]) k++; const a = K[k], b = K[Math.max(0, k - 1)], t = back((f - a[0]) / (a[3] ?? 9)), m = (u: P2, v: P2): P2 => [mix(u[0], v[0], t), mix(u[1], v[1], t)]; return [m(b[1], a[1]), m(b[2], a[2])]; };
