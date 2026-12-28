// Max as Joseph Merlin, inventor (London, about 1770). Same face pieces and acting engine as always: eyes first, head 7 frames later, body last,
// a blink every 3 to 4 s, never a frozen pose, straight arms (arms.ts). New: wheels under his shoes, a violin he really bows, three costumes, a back view.
import { bent } from "../../arms";
import { Pen } from "./toon";
import { MC, MaxExpr } from "../../max";
import { act, clamp, ease, back, mix, paintHead } from "../../max_act";
import { bow, elbow, hand, wrap, P2, Pose, INKH } from "./hands";
const PenAny = (p: Pen) => p as unknown as Parameters<typeof paintHead>[0];
export const N = 1998;
const CREAM = "#fff3de", NAVY = "#2b3a78", NAVY2 = "#1b2754", FELT = "#372c52", BOOT = "#1e1226", GOLD = "#ffc81a", WOODV = "#c8702a";
const BLINKS = Array.from({ length: 20 }, (_, i) => 32 + i * 103 + (i % 3) * 8);
const EX: [number, MaxExpr][] = [[0, "happy"], [56, "happy"], [98, "happy"], [133, "happy"], [141, "scared"], [186, "neutral"], [214, "happy"], [269, "suspicious"], [300, "happy"], [335, "happy"], [393, "happy"], [424, "suspicious"], [440, "happy"], [459, "happy"], [513, "suspicious"], [544, "angry"], [556, "happy"], [568, "suspicious"], [606, "happy"], [646, "suspicious"], [690, "happy"], [714, "happy"], [742, "neutral"], [756, "scared"], [763, "happy"], [773, "suspicious"], [779, "happy"], [798, "suspicious"], [832, "happy"], [873, "neutral"], [880, "scared"], [915, "scared"], [952, "happy"], [1018, "happy"], [1074, "happy"], [1124, "happy"], [1134, "scared"], [1186, "scared"], [1220, "scared"], [1240, "sad"], [1259, "sad"], [1294, "scared"], [1312, "sad"], [1327, "sad"], [1342, "neutral"], [1352, "happy"], [1364, "angry"], [1392, "happy"], [1411, "neutral"], [1440, "happy"], [1462, "happy"], [1519, "neutral"], [1550, "happy"], [1592, "happy"], [1621, "scared"], [1640, "happy"], [1652, "scared"], [1681, "scared"], [1700, "happy"], [1724, "happy"], [1778, "happy"], [1845, "happy"], [1872, "scared"], [1886, "happy"], [1900, "happy"], [1941, "scared"], [1974, "sad"]];
const LOOKS: [number, P2][] = [[0, [0.3, 0.2]], [30, [-0.5, 0]], [56, [0.7, 0.5]], [98, [0, 0]], [133, [0, 0]], [146, [-0.7, 0.2]], [160, [0.6, 0.4]], [172, [0, 0]], [186, [0.8, 0]], [214, [0, 0]], [240, [-0.8, 0]], [269, [0.8, 0.4]], [300, [0.7, 0.3]], [318, [0, 0]], [335, [0, 0]], [356, [-0.8, 0]], [376, [0.8, 0]], [393, [0, 0]], [420, [0.8, 0]], [440, [-0.7, 0]], [459, [0.8, -0.3]], [499, [0.8, 0.2]], [513, [0, 0]], [532, [0.8, 0]], [548, [0, 0]], [568, [0.8, 0]], [646, [-0.8, 0]], [668, [0, 0]], [690, [0.2, 0.7]], [714, [0, -0.6]], [742, [0.3, 0.9]], [763, [0, 0.2]], [772, [0.3, 0.9]], [784, [0, 0]], [798, [0.8, -0.2]], [820, [0, 0]], [836, [0.8, 0.1]], [858, [0, 0]], [873, [-0.8, 0]], [890, [0.8, 0]], [915, [-0.7, 0]], [952, [0, 0]], [1018, [0, 0]], [1124, [0.5, 0.2]], [1134, [0, 0]], [1220, [-0.7, 0.4]], [1240, [0.6, 0.4]], [1259, [0, 0.4]], [1286, [-0.7, 0]], [1304, [0.6, -0.7]], [1327, [0, 0.6]], [1338, [0.8, 0.6]], [1352, [0.5, 0.5]], [1364, [0.6, 0.5]], [1392, [0, 0]], [1411, [0.8, 0.2]], [1440, [0.6, 0.2]], [1462, [0.7, 0.5]], [1519, [0.8, 0.2]], [1542, [0.5, 0.4]], [1570, [0, 0]], [1592, [0.8, 0]], [1621, [0.8, 0.2]], [1652, [0.8, 0]], [1681, [0.4, 0.3]], [1700, [0, 0]], [1778, [0, 0]], [1845, [0, 0]], [1872, [-0.6, 0.6]], [1886, [0, 0]], [1900, [-0.6, 0.3]], [1922, [0.6, 0.3]], [1940, [0, 0]], [1961, [-0.7, 0.2]], [1967, [0.7, 0.2]], [1974, [0, 0]]];
const step = <T,>(K: [number, T][], f: number) => { let v = K[0][1]; for (const [a, x] of K) if (f >= a) v = x; return v; };
const A = act(N, (f) => step(LOOKS, f), BLINKS);
export const exprAt = (f: number) => { let k = 0; while (k < EX.length - 1 && f >= EX[k + 1][0]) k++; return { e: EX[k][1], age: f - EX[k][0], first: k === 0 }; };
export const actedAt = (f: number) => A[clamp(f, 0, N - 1)];

export type HoldItem = "hammer" | "chalk" | "rod" | "rodU" | "viol" | "viol2" | "shoe" | "violW" | "bowW";
export type MaxO = {
  mode?: "stand" | "walk" | "sit"; L: P2; R: P2; lp?: Pose; rp?: Pose; ld?: number; rd?: number;
  hl?: HoldItem; hr?: HoldItem; phase?: number; /** how far the feet swing apart when walking */ stride?: number; hat?: boolean; lean?: number; hop?: number; noLegs?: boolean; noArms?: boolean; k?: number;
  /** wheels under his shoes, turned by this angle */ skate?: number; /** where his feet are (default: under him) */ feet?: [P2, P2];
  /** he plays: how far the bow is drawn, -1 to 1 (L and R are ignored) */ bow?: number;
  /** what he wears */ wear?: "coat" | "luck" | "doc" | "night"; /** a bandaged head */ band?: boolean; /** seen from behind */ back?: boolean; /** the face stays this way */ e?: MaxExpr;
};
/** a rough circle of curls: his doctor's wig */
const curls = (p: Pen, dx: number, dy: number) => { const C: [number, number, number][] = [[-128, 60, 34], [128, 60, 34], [-132, 6, 38], [132, 6, 38], [-118, -52, 40], [118, -52, 40], [-78, -98, 44], [78, -98, 44], [0, -116, 50], [-40, -62, 34], [40, -62, 34]]; for (const [x, y, r] of C) { p.ell(300 + dx + x, 300 + dy + y, r, r * 0.9, "#ffffff", 11); p.arc(300 + dx + x, 303 + dy + y, r * 0.5, r * 0.42, 20, 250, 6, "#b8b0c8"); } };
/** his black three-cornered hat with gold lace and a feather. turn = the head's turn, up = how far it has jumped */
export const hatD = (p: Pen, turn: number, up = 0, tilt = 0) => { const g = p.g, dx = turn * 14; g.save(); g.translate(300 + dx, 245 - up); g.rotate(tilt); g.translate(-300, -236);
  const F: P2[] = [[404, 190], [440, 120], [500, 74], [548, 84], [520, 130], [470, 170], [420, 206]]; p.poly(F, "#ffffff", 12); p.stroke([[414, 196], [520, 92]], 6, "#a89fc0");
  p.poly([[218, 214], ...bow([214, 128], [240, 76], [300, 74]), ...bow([360, 76], [386, 128], [382, 214])], FELT, 14);
  const B: P2[] = [...bow([116, 162], [210, 252], [300, 254]), ...bow([300, 254], [390, 252], [484, 162]), ...bow([484, 162], [404, 128], [366, 176]), ...bow([352, 186], [300, 214], [248, 186]), ...bow([234, 176], [196, 128], [116, 162])];
  p.poly(B, FELT, 15); p.stroke([...bow([140, 160], [198, 146], [230, 190]), ...bow([246, 200], [300, 228], [354, 200]), ...bow([370, 190], [402, 146], [460, 160])], 13, GOLD); g.restore(); };
/** the violin: chin end at (x, y), neck along ang; s = size */
export const violinD = (p: Pen, x: number, y: number, ang: number, s = 1, cut?: "body" | "neck") => { const g = p.g; g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
  if (cut !== "body") { p.stroke([[128, 0], [250, 0]], 40, INKH); p.stroke([[128, 0], [250, 0]], 20, "#4e2a30"); p.ell(262, 0, 21, 21, INKH, 0); p.ell(262, 0, 11, 11, WOODV, 0); for (const q of [-1, 1]) p.stroke([[238, q * 4], [238, q * 26]], 11, INKH); if (cut) p.poly([[122, -14], [138, -4], [124, 2], [140, 12], [160, 12], [160, -14]], "#e0a060", 6); }
  if (cut !== "neck") { const O: P2[] = [...bow([2, 0], [0, -46], [38, -46]), ...bow([56, -44], [70, -24], [86, -24]), ...bow([96, -24], [104, -38], [122, -36]), ...bow([156, -30], [156, 30], [122, 36]), ...bow([104, 38], [96, 24], [86, 24]), ...bow([70, 24], [56, 44], [38, 46]), ...bow([0, 46], [2, 20], [2, 0])]; p.poly(O, WOODV, 13); p.poly([[16, -26], [44, -34], [52, -28], [24, -14]], "#e89448", 0); for (const q of [-1, 1]) p.stroke([[66, q * 14], [92, q * 11]], 7, INKH); p.poly([[8, -9], [46, -6], [46, 6], [8, 9]], "#4e2a30", 0); p.stroke([[78, -15], [78, 15]], 7, CREAM); if (!cut) { p.poly([[96, -8], [250, -6], [250, 6], [96, 8]], "#4e2a30", 0); } else p.poly([[128, -16], [150, -10], [136, -2], [152, 6], [128, 14]], "#e0a060", 7); }
  if (!cut) for (const q of [-3.4, 3.4]) p.stroke([[40, q], [244, q]], 2.6, CREAM); g.restore(); };
/** the bow from the hand at a, L long, along ang */
export const bowD = (p: Pen, a: P2, ang: number, L = 300) => { const c = Math.cos(ang), s = Math.sin(ang), at = (r: number, w: number): P2 => [a[0] + c * r - s * w, a[1] + s * r + c * w]; p.stroke([at(-34, 0), at(L, 0)], 17, INKH); p.stroke([at(-20, 11), at(L - 8, 9)], 9, INKH); p.stroke([at(-30, 0), at(L - 4, 0)], 7, WOODV); p.stroke([at(-16, 11), at(L - 12, 9)], 4, CREAM); };
/** one little metal wheel */
export const wheelP = (p: Pen, x: number, y: number, r: number, a: number, w = 7) => { p.ell(x, y, r, r, "#c8c0da", w); for (let i = 0; i < 3; i++) { const t = a + (i * Math.PI) / 3; p.stroke([[x - r * 0.8 * Math.cos(t), y - r * 0.8 * Math.sin(t)], [x + r * 0.8 * Math.cos(t), y + r * 0.8 * Math.sin(t)]], w * 0.62, INKH); } p.ell(x, y, r * 0.3, r * 0.3, GOLD, w * 0.6); };
/** how far the cap has jumped off the head at frame f: a hop when he gets scared, a little lag at every change of face */
export const capUp = (f: number) => { const { e, age, first } = exprAt(f); if (first) return 0; const u = clamp(age / 12), h = e === "scared" ? 40 : 10; return h * Math.sin(u * Math.PI) * (1 - 0.3 * u); };
const sleeve = (p: Pen, sh: P2, ha: P2, lit: string, sd: number) => { const out = Math.sign(sh[0] - 300) || -sd, ea = elbow(sh, ha, 215, 1), eb = elbow(sh, ha, 215, -1), sc = (e: P2) => e[1] + out * e[0] * 0.8, el = sc(ea) > sc(eb) ? ea : eb, pts = bent(sh, el, ha); p.stroke(pts, 66, INKH); p.stroke(pts, 40, lit); const q = pts[pts.length - 3]; return Math.atan2(ha[1] - q[1], ha[0] - q[0]); };

/** things in one hand: drawn before the fingers close over them */
const item = (p: Pen, it: HoldItem, [x, y]: P2, sd: number, f: number) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(sd, 1);
  if (it === "hammer") { g.rotate(1.25 * clamp((y - 300) / 130)); p.stroke([[0, 70], [0, -120]], 34, INKH); p.stroke([[0, 68], [0, -118]], 15, "#c98a5c"); p.poly([[-78, -196], [78, -196], [78, -104], [-78, -104]], "#a4532c", 14); for (const u of [-46, 46]) p.stroke([[u, -190], [u, -110]], 7); }
  if (it === "chalk") { p.stroke([[-4, 10], [26, -44]], 30, INKH); p.stroke([[-4, 10], [26, -44]], 14, "#ffffff"); }
  if (it === "rod") { p.stroke([[-40, 14], [190, -66]], 32, INKH); p.stroke([[-40, 14], [186, -64]], 14, GOLD); p.ell(204, -72, 30, 30, GOLD, 12); }
  if (it === "rodU") { p.stroke([[-6, 60], [10, -170]], 32, INKH); p.stroke([[-6, 58], [10, -166]], 14, GOLD); p.ell(11, -186, 30, 30, GOLD, 12); }
  if (it === "viol") { g.rotate(-0.9 + 0.06 * Math.sin(f / 5)); g.scale(1, 1); violinD(p, -262, 0, 0, 1.5, "neck"); }
  if (it === "viol2") { g.rotate(-0.9 - 0.06 * Math.sin(f / 6)); violinD(p, -84, 0, 0, 1.5, "body"); }
  if (it === "violW") { g.rotate(-1.15 + 0.12 * Math.sin(f / 2.5)); violinD(p, -222, 0, 0, 1.12); }
  if (it === "bowW") { g.scale(1, 1); bowD(p, [0, 0], -1.0 + 0.2 * Math.sin(f / 2), 300); }
  if (it === "shoe") { g.translate(20, -34); shoeD(p, f * 0.2, 0.46); }
  g.restore();
};
/** one skate from the side, toe to the right, about 420 wide at k = 1, origin at the ankle */
export const shoeD = (p: Pen, spin: number, k = 1, spark = false) => { const g = p.g; g.save(); g.scale(k, k); g.translate(-60, -60);
  const S: P2[] = [[-120, -110], [-20, -110], ...bow([-10, -40], [60, -20], [150, 10]), ...bow([232, 30], [268, 60], [262, 104]), [-120, 104], ...bow([-134, 60], [-136, -40], [-120, -110])]; p.poly(S, "#372c52", 20); p.poly([[-104, -96], [-62, -96], [-70, 40], [-112, 40]], "#4e4078", 0); p.poly([[-128, -126], [-12, -126], [-12, -90], [-128, -90]], "#d9352c", 15);
  p.poly([[26, -52], [104, -30], [90, 30], [10, 8]], GOLD, 14); p.poly([[44, -30], [82, -18], [74, 10], [34, 0]], "#372c52", 8);
  p.poly([[-140, 96], [276, 96], [276, 128], [-140, 128]], "#a4532c", 16); p.poly([[-96, 120], [236, 120], [214, 164], [-74, 164]], "#c8c0da", 13); for (const [i, x] of [-56, 70, 196].entries()) wheelP(p, x, 178, 50, spin + i * 0.5, 15); if (spark) p.poly([[250, 170], [262, 196], [290, 206], [262, 216], [250, 242], [238, 216], [210, 206], [238, 196]], "#ffffff", 0); g.restore(); };
export const SOLE = 900, SITY = 728;
export const drawMax = (p: Pen, f: number, o: MaxO) => {
  const g = p.g, wear = o.wear ?? "coat", COAT = wear === "luck" ? GOLD : wear === "doc" ? "#5c4a9c" : wear === "night" ? "#fff6ea" : "#d9352c", COAT2 = wear === "luck" ? "#e09a1c" : wear === "doc" ? "#46387c" : wear === "night" ? "#dccbe0" : "#a8242c", a = actedAt(f), X = exprAt(f), e = o.e ?? X.e, age = o.e ? 20 : X.age, first = X.first, pop = first || o.e ? 0 : Math.exp(-age / 4.5) * Math.cos(age * 0.85), mode = o.mode ?? "stand", seated = mode === "sit";
  const shake = e === "scared" ? 3 * Math.sin(f * 2.4) : e === "angry" ? 1.6 * Math.sin(f * 2.1) : 0;
  const soon = !o.e && EX.some(([s]) => s > 0 && f >= s - 3 && f < s) ? 1 : 0, breath = Math.sin(f / 12), sway = Math.sin(f / 23) + 0.4 * Math.sin(f / 9.5);
  const walk = mode === "walk" ? (o.phase ?? 0) * Math.PI * 2 : 0, wheel = o.skate !== undefined ? 34 : 0, bob = (mode === "walk" ? -10 * Math.abs(Math.sin(walk)) : 0) - wheel;
  const sq = 0.09 * soon + 0.07 * a.blink - 0.13 * pop + (e === "sad" ? 0.05 : 0), duck = (e === "suspicious" ? 9 : e === "angry" ? 10 : e === "sad" ? 22 : 0) * ease(age / 8);
  const lean = a.lean * 20 + sway * (seated ? 4 : 7) + (o.lean ?? 0), up = bob - (o.hop ?? 0), sh = (sd: number): P2 => [300 + sd * 56 + lean * 0.8, 458 + up + breath * 3];
  const playing = o.bow !== undefined, bk = o.back ? -1 : 1;
  // legs: navy breeches, white stockings, buckled shoes
  if (!o.noLegs) for (const sd of [-1, 1]) {
    const ph = walk + (sd > 0 ? Math.PI : 0), lift = mode === "walk" ? Math.max(0, Math.sin(ph)) * (o.stride ? 90 : 40) : (o.hop ?? 0) * 0.8, fx = 300 + sd * 34 + (mode === "walk" ? Math.cos(ph) * (o.stride ?? 10) : 0), F0 = o.feet?.[sd < 0 ? 0 : 1], hip: P2 = [300 + sd * 32 + lean * 0.5, 636 + up], ft: P2 = F0 ? [F0[0], F0[1] - wheel] : [fx, 856 - lift - wheel];
    const kn: P2 = F0 ? [(hip[0] + ft[0]) / 2 + sd * 26, (hip[1] + ft[1]) / 2 - 8] : [(hip[0] + ft[0]) / 2 + sd * (4 + lift * 0.4) - (sd > 0 ? sway * 3 : 0), (hip[1] + ft[1]) / 2];
    const bare = wear === "luck" || wear === "night"; p.stroke([hip, kn, ft], 64, INKH); p.stroke([hip, kn, ft], 38, wear === "night" ? MC.skin : "#fffaf0"); if (!bare) { p.stroke([hip, kn], 76, INKH); p.stroke([hip, kn], 50, sd < 0 ? NAVY2 : NAVY); p.stroke([[kn[0] - 21, kn[1] + 4], [kn[0] + 21, kn[1] + 4]], 13, GOLD); }
    const y = ft[1], x = ft[0], tw = F0 ? Math.max(-0.5, Math.min(0.5, (x - 300 - sd * 34) / 260)) : 0; g.save(); g.translate(x, y); g.rotate(-tw); const S: P2[] = [[-26, -14], [26, -14], [sd * 46, 18], [sd * 48, 44], [-sd * 30, 44]]; p.poly(S, BOOT, 13); p.poly([[-15, 0], [15, 0], [15, 23], [-15, 23]], GOLD, 5); p.ell(0, 11, 6, 5, BOOT, 0);
    if (wheel) { p.poly([[-34, 42], [54, 42], [54, 54], [-34, 54]].map(([u, v]) => [u * sd, v] as P2), "#a4532c", 8); for (const u of [-20, 10, 40]) wheelP(p, u * sd, 64, 14, (o.skate ?? 0) + u, 7); } g.restore();
  }
  // body
  g.save(); g.translate(300, 676 + up); g.transform(1 + sq * 0.3 + breath * 0.008, 0, -lean / 250, 1 - sq * 0.25 + breath * 0.012, 0, 0); g.translate(-300, -676);
  const T: P2[] = [...bow([250, 410], [222, 420], [222, 480]), ...bow([220, 590], [214, 672], [300, 678]), ...bow([386, 672], [380, 590], [378, 480]), ...bow([378, 420], [350, 410], [350, 408])], sw = 6 * Math.sin(f / 16) + (mode === "walk" ? 14 * Math.sin(walk) : 0) + (wheel ? 8 * Math.sin(f / 3) : 0);
  if (wear === "luck") { // a wide golden gown with lace and clovers
    const G: P2[] = [[238, 580], ...bow([200, 640], [96, 650], [84, 720]), [70 + sw, 846], ...bow([70 + sw, 846], [300, 880], [530 + sw, 846]), [516, 720], ...bow([504, 650], [400, 640], [362, 580])]; p.poly(G, COAT, 15); p.clip(G, () => { p.poly([[60, 560], [226, 560], [170, 900], [40, 900]], COAT2, 0); p.poly([[262, 580], [338, 580], [400 + sw, 890], [200 + sw, 890]], CREAM, 9); for (let i = 0; i < 9; i++) p.ell(76 + i * 56 + sw, 846, 32, 22, CREAM, 8); }); p.poly(G, null, 15); for (const [x, y] of [[150, 760], [450, 760], [300, 720]]) for (let i = 0; i < 4; i++) p.ell(x + 15 * Math.cos(0.78 + i * 1.57), y + 15 * Math.sin(0.78 + i * 1.57), 15, 15, "#3f8f6a", 5);
    p.poly(T, COAT, 15); p.poly([[256, 412], [344, 412], [330, 640], [270, 640]], CREAM, 8); for (const y of [470, 530, 590]) { p.poly([[300, y], [268, y - 16], [268, y + 16]], "#d9352c", 6); p.poly([[300, y], [332, y - 16], [332, y + 16]], "#d9352c", 6); } }
  else if (wear === "doc") { const G: P2[] = [[222, 480], [196, 650], [176 + sw, 806], ...bow([176 + sw, 806], [300, 830], [424 + sw, 806]), [404, 650], [378, 480]]; p.poly(G, COAT, 15); p.clip(G, () => { p.poly([[150, 470], [250, 470], [240, 840], [140, 840]], COAT2, 0); }); p.poly(G, null, 15); p.poly(T, COAT, 0); p.clip(T, () => p.poly([[180, 380], [250, 380], [250, 700], [180, 700]], COAT2, 0)); p.stroke(T.slice(0, 18), 15); p.stroke(T.slice(-35), 15); p.poly([[256, 410], [344, 410], [326, 540], [300, 560], [274, 540]], "#ffffff", 11); p.stroke([[300, 566], [300 + sw * 0.4, 800]], 9); for (const y of [610, 670, 730]) p.ell(322, y, 9, 9, GOLD, 6); }
  else if (wear === "night") { const G: P2[] = [[222, 480], [200, 660], [180 + sw, 770], [420 + sw, 770], [400, 660], [378, 480]]; p.poly(G, COAT, 15); p.poly(T, COAT, 0); p.stroke(T.slice(0, 18), 15); p.stroke(T.slice(-35), 15); p.poly([[256, 408], [300, 470], [344, 408]], MC.skin, 9); }
  else { // a red coat with gold edges over a gold waistcoat, a lace cravat
    if (!seated) for (const sd of [-1, 1]) { const K: P2[] = [[300 + sd * 82, 580], [300 + sd * 8, 600], [300 + sd * 40 + sw * 0.6, 770], [300 + sd * 138 + sw, 752]]; p.poly(K, sd < 0 ? COAT2 : COAT, 14); p.stroke([[300 + sd * 20, 618], [300 + sd * 46 + sw * 0.6, 752]], 9, GOLD); }
    p.poly(T, COAT, 0); p.clip(T, () => { p.poly([[180, 380], [256, 380], [246, 520], [250, 700], [180, 700]], COAT2, 0); if (o.back) { p.stroke([[300, 400], [300, 700]], 7); for (const s of [-1, 1]) p.ell(300 + s * 26, 610, 10, 10, GOLD, 6); } else { p.poly([[252, 400], [348, 400], [340, 660], [260, 660]], GOLD, 7); for (const s of [-1, 1]) p.poly([[300 + s * 48, 400], [300 + s * 76, 400], [300 + s * 84, 700], [300 + s * 34, 700], [300 + s * 26, 560]], s < 0 ? COAT2 : COAT, 8); for (const y of [530, 572, 614]) p.ell(300, y, 7, 7, INKH, 0); for (const s of [-1, 1]) for (const y of [500, 550, 600]) p.ell(300 + s * 56, y, 7, 7, GOLD, 5); } });
    p.poly(T, null, 15); if (!o.back) { const s1 = 4 * Math.sin(f / 6) + (wheel ? 5 * Math.sin(f / 2.3) : 0); p.poly([[258, 404], [342, 404], [338, 440], [262, 440]], "#ffffff", 9); p.poly([[272, 436], [328, 436], [346 + s1, 486], [322 + s1, 478], [300 + s1, 500], [278 + s1, 478], [254 + s1, 486]], "#ffffff", 9); p.stroke([[300, 442], [300 + s1 * 0.6, 482]], 5, "#a89fc0"); } }
  g.restore();
  // the violin goes under his chin
  const VX = 300 + bk * (26 + lean * 0.8 * bk), VY = 470 + up + breath * 3, VA = -0.33 + 0.03 * Math.sin(f / 4), va = o.back ? Math.PI - VA : VA, along = (r: number): P2 => [VX + Math.cos(va) * r, VY + Math.sin(va) * r];
  if (playing) { const n0 = along(222); sleeve(p, sh(bk), [n0[0], n0[1] + 16], COAT, -bk); violinD(p, VX, VY, va, 1.16); }
  // head
  const t = clamp(playing ? a.head[0] * 0.45 + 0.1 : a.head[0], -1.15, 1.15), hx = lean + t * 4 + shake, hy = up + duck + breath * 3.4 + a.head[1] * 9 + 14 * soon + 30 * sq;
  p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 66, INKH); p.stroke([[300 + lean * 0.8, 432 + up], [300 + hx, 386 + hy]], 40, MC.skin2);
  g.save(); g.translate(300 + hx, 402 + hy); g.rotate(t * 0.13 + (playing ? bk * 0.1 : 0) + (e === "sad" ? 0.09 : 0) + shake * 0.006 + sway * 0.012); g.scale(1 + sq, 1 - sq); g.translate(-300, -402);
  if (o.back) { const s1 = 9 * Math.sin(f / 5); p.ell(300, 300, 108, 112, MC.hair, 15); p.poly([[206, 300], [250, 412], [350, 412], [394, 300]], MC.hair, 0); for (const u of [-50, 0, 50]) p.stroke([[300 + u, 250], [300 + u * 0.6, 392]], 6, MC.hair2); p.poly([[282, 398], [318, 398], [326 + s1, 500], [300 + s1, 530], [276 + s1, 500]], MC.hair, 13); for (const s of [-1, 1]) p.poly([[300, 412], [300 + s * 52, 388], [300 + s * 52, 440]], BOOT, 8); g.save(); g.translate(0, 26); hatD(p, 0, 0, 0.03 * Math.sin(f / 9)); g.restore(); }
  else {
    const hat = o.hat !== false && wear === "coat" && !o.band, hair = hat ? 13 : (e === "scared" ? -46 : e === "sad" ? 20 : e === "angry" ? -10 : 0) * ease(age / 5) + 5 * Math.sin(f / 7);
    paintHead(PenAny(p), a, { e, age, first, hair, cross: 0, say: null });
    if (hat) hatD(p, t, capUp(f), -0.05 * t + 0.03 * Math.sin(f / 9));
    if (wear === "doc") { curls(p, t * 14, -8); for (const s of [-1, 1]) { p.ell(300 + t * 30 + s * 45, 316, 45, 45, null as unknown as string, 0); g.strokeStyle = GOLD; g.lineWidth = 13; g.beginPath(); g.arc(300 + t * 30 + s * 45, 316, 43, 0, 7); g.stroke(); g.strokeStyle = INKH; g.lineWidth = 4; g.beginPath(); g.arc(300 + t * 30 + s * 45, 316, 50, 0, 7); g.stroke(); } }
    if (wear === "luck") { const w2 = 4 * Math.sin(f / 6); for (const [x, y, c] of [[-92, 222, "#3f8f6a"], [-50, 196, "#ffffff"], [0, 184, "#3f8f6a"], [50, 196, "#d9352c"], [92, 222, "#3f8f6a"]] as const) for (let i = 0; i < 4; i++) p.ell(300 + t * 14 + x + 17 * Math.cos(0.78 + i * 1.57), y + w2 * 0.4 + 17 * Math.sin(0.78 + i * 1.57), 18, 18, c, 6); for (const s of [-1, 1]) p.ell(300 + t * 10 + s * 104, 372 + w2, 13, 17, GOLD, 7); for (const s of [-1, 1]) p.ell(300 + t * 34 + s * 70, 356, 18, 11, "#f2a0a8", 0); }
    if (o.band) { const B: P2[] = [...bow([196, 262], [300, 232], [404, 262]), ...bow([406, 214], [300, 180], [194, 214])]; p.poly(B, "#ffffff", 13); for (const x of [238, 290, 342]) p.stroke([[x, 238 - 8 * Math.sin((x - 200) / 65)], [x + 24, 204 - 8 * Math.sin((x - 200) / 65)]], 5, "#c8c0da"); for (const s of [-1, 1]) p.stroke([[352 + s * 14, 380 - s * 14], [352 - s * 14, 380 + s * 14]], 13, "#f2c8a0"); }
  }
  g.restore();
  // arms: the hands drift a little, so nothing is ever frozen
  const dr = (h: P2, s: number): P2 => [h[0] + 3 * Math.sin(f / 11 + s), h[1] + up * 0.6 + 4 * Math.sin(f / 14 + s * 2) + breath * 2];
  if (playing) { // one hand on the neck, the other draws the bow across the strings
    const N0 = along(222), C = along(100), ang = o.back ? Math.PI + 1.12 : -1.12, r = 140 + 52 * (o.bow ?? 0), H: P2 = [C[0] - Math.cos(ang) * r, C[1] - Math.sin(ang) * r], ns = bk;
    wrap(p, N0[0], N0[1], ns, 0.92, MC.skin); bowD(p, H, ang, 300); const d = sleeve(p, sh(-ns), H, COAT2, ns); hand(p, H, d, 0.96, "fist", MC.skin, -ns, CREAM);
    return;
  }
  const L = dr(o.L, 0), R = dr(o.R, 2);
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
/** his whole head and hat on their own, dizzy: spirals for eyes. Drawn round (300, 300) */
export const dizzyD = (p: Pen, f: number) => { const g = p.g; paintHead(PenAny(p), { ...actedAt(1000), head: [0, 0], eye: [0, 0], blink: 0 }, { e: "scared", age: 20, first: false, hair: 13, cross: 0, say: null }); for (const s of [-1, 1]) { const x = 300 + s * 47; p.ell(x, 312, 46, 48, "#ffffff", 11); const P: P2[] = []; for (let i = 0; i <= 40; i++) { const a = i * 0.36 + s * f * 0.35, r = 3 + i * 0.85; P.push([x + r * Math.cos(a), 312 + r * Math.sin(a)]); } p.stroke(P, 8, INKH); } g.save(); hatD(p, 0); g.restore(); };
