// Who is in the film (one Look each, a closed set of colours) and the things they carry: rocks, tools, animals. All flat drawings.
import { mix as mixC, Pen } from "./toon";
import { bow, INKH as INK, P2 } from "./hands";
import { dk, hh, lt, Look } from "./folk";

const CREAM = "#fff3de", GOLD = "#ffc81a", RED = "#d9352c", GREEN = "#3f8f6a", BLUE = "#4f62a8", BROWN = "#a4532c", LILAC = "#a89fc0", VIOLET = "#7a7098", WOOD = "#c98a5c", STEEL = "#c8c0da";
const L = (o: Partial<Look> & Pick<Look, "k" | "hair" | "hk" | "cut" | "c">): Look => o;
export const SIM = L({ k: "sim", hair: "#c4501f", hk: "max", hat: "felt", hc: "#7a4a2c", hb: RED, cut: "vest", c: RED, shirt: CREAM, legs: BLUE, scarf: GREEN, bag: true });
export const TOM = L({ k: "tom", hair: "#6e3426", hk: "crop", hat: "knit", hc: BLUE, hb: GOLD, cut: "vest", c: GOLD, shirt: CREAM, legs: BROWN, freck: true, rosy: true, scale: 0.7, skin: "#ffe9cf" });
export const GRAN = L({ zest: 1.2, k: "gran", hair: "#e6dcf0", hk: "part", hat: "mob", hc: "#ffffff", hb: LILAC, cut: "gown", c: VIOLET, c2: LILAC, skirt: VIOLET, apron: CREAM, scarf: "#ffffff", specs: true, old: true, rosy: true, W: 1.12, scale: 0.84, skin: "#ffe9d4" });
export const BAKER = L({ k: "baker", hair: "#6e3426", hk: "crop", hat: "cook", hc: "#ffffff", cut: "apron", c: "#ffffff", shirt: "#f2c79a", legs: BROWN, mous: "#6e3426", rosy: true, W: 1.42, belly: 16, skin: "#ffe3c6" });
export const SMITH = L({ zest: 2, k: "smith", hair: "#2a1a30", hk: "bald", beard: "#2a1a30", cut: "apron", c: BROWN, shirt: STEEL, legs: "#4e4372", W: 1.4, skin: "#c98d62", scale: 1.16 });
export const ANN = L({ k: "ann", hair: "#2a1a30", hk: "part", hat: "mob", hc: CREAM, hb: GREEN, cut: "gown", c: GREEN, c2: CREAM, skirt: GOLD, apron: "#ffffff", rosy: true, W: 0.94, skin: "#ffe3c6" });
export const SHEP = L({ zest: 1.3, k: "shep", hair: LILAC, hk: "crop", hat: "straw", hc: "#e8b84a", hb: GREEN, cut: "smock", c: "#e6d3b4", legs: "#6e3426", beard: "#d9d2ea", scarf: GREEN, W: 1.08, skin: "#f7d0a8" });
export const FARMER = L({ zest: 1.25, k: "farmer", hair: "#d9803c", hk: "crop", hat: "round", hc: "#4e4372", hb: CREAM, cut: "vest", c: GREEN, shirt: "#fff3de", legs: BROWN, scarf: RED, W: 1.16, mous: "#d9803c", skin: "#ffe3c6" });
export const VICAR = L({ zest: 1.25, k: "vicar", hair: "#e6dcf0", hk: "wig", hat: "round", hc: "#2a1a30", hb: "#4e4372", cut: "coat", c: "#372c52", c2: LILAC, shirt: "#372c52", legs: "#2a1a30", bands: true, W: 0.92, specs: true, hs: [0.95, 1.05], skin: "#fff1dd" });
export const LORD = L({ zest: 1.7, k: "lord", hair: "#ffffff", hk: "wig", hat: "tri", hc: "#2b3a78", hb: GOLD, cut: "coat", c: BLUE, c2: GOLD, shirt: GOLD, legs: "#2b3a78", scarf: "#ffffff", rosy: true, W: 1.5, belly: 20, skin: "#ffe3c6" });
export const FOP = L({ zest: 1.15, k: "fop", hair: LILAC, hk: "wig", hat: "tri", hc: "#372c52", hb: CREAM, cut: "coat", c: "#d9839c", c2: CREAM, shirt: CREAM, legs: "#b8607c", scarf: "#ffffff", W: 0.86, hs: [0.93, 1.07], skin: "#fff1dd" });
export const SQUIRE = L({ zest: 1.25, k: "squire", hair: "#e6dcf0", hk: "wig", hat: "tri", hc: "#6e3426", hb: GOLD, cut: "coat", c: GREEN, c2: GOLD, shirt: CREAM, legs: "#6e3426", scarf: "#ffffff", mous: "#a89fc0", old: true, W: 1.1, skin: "#ffe9d4" });
export const DUCHESS = L({ k: "duch", hair: "#ffffff", hk: "tower", cut: "gown", c: "#d9839c", c2: CREAM, skirt: "#d9839c", rosy: true, W: 1.05, skin: "#fff1dd" });
export const PORTER = L({ zest: 1.6, k: "porter", hair: "#2a1a30", hk: "curls", cut: "vest", c: BLUE, shirt: CREAM, legs: BROWN, scarf: GOLD, W: 1.1, skin: "#8a5a3c" });
export const MEG = L({ k: "meg", hair: "#d9803c", hk: "braids", cut: "gown", c: RED, c2: CREAM, skirt: RED, apron: CREAM, freck: true, rosy: true, scale: 0.66, skin: "#fff1dd" });
export const BESS = L({ zest: 1.7, k: "bess", hair: "#c4501f", hk: "long", hat: "bonnet", hc: "#e8b84a", hb: RED, cut: "gown", c: BLUE, c2: CREAM, skirt: BLUE, scarf: CREAM, rosy: true, W: 1.2, belly: 6, skin: "#ffe9cf" });

// ---------------- rocks ----------------
export type Rock = { s: number; w: number; h: number; c: string; moss?: boolean; shell?: boolean };
/** every trip another one: grey, sandstone, red sandstone, chalk */
export const ROCKS: Rock[] = [{ s: 3, w: 350, h: 236, c: "#a89fc0" }, { s: 8, w: 420, h: 280, c: "#d9a066", moss: true }, { s: 5, w: 300, h: 190, c: "#c8c0da" }, { s: 11, w: 330, h: 214, c: "#b88a78" }, { s: 14, w: 280, h: 230, c: "#e6d3b4" }, { s: 19, w: 380, h: 210, c: "#9a90b4", moss: true }, { s: 23, w: 340, h: 250, c: "#d8b48a", shell: true }, { s: 29, w: 300, h: 220, c: "#b3a9c9" }];
export const rockPts = (r: Rock): P2[] => Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * Math.PI * 2 + 0.2, k = 0.9 + 0.2 * hh(r.s, i); return [Math.cos(a) * (r.w / 2) * k, Math.min(0, -r.h / 2 + Math.sin(a) * (r.h / 2) * k * 1.04)] as P2; });
/** a rock standing on (x, y); k = size */
export const rockP = (p: Pen, r: Rock, x: number, y: number, k = 1, ol = 15) => {
  const g = p.g, P = rockPts(r), W = r.w, H = r.h, sc = (s: number, dx: number, dy: number): P2[] => P.map(([a, b]) => [a * s + dx * W, (b + H / 2) * s - H / 2 + dy * H]); g.save(); g.translate(x, y); g.scale(k, k);
  p.poly(P, dk(r.c, 0.34), 0); p.clip(P, () => { p.poly(sc(0.97, 0.1, -0.1), r.c, 0); p.poly(sc(0.5, 0.17, -0.27), lt(r.c, 0.34), 0); for (let i = 0; i < 7; i++) p.ell((hh(r.s, 30 + i) - 0.5) * W * 0.8, -H * (0.12 + 0.7 * hh(r.s, 40 + i)), 5 + 7 * hh(r.s, 50 + i), 4 + 4 * hh(r.s, 60 + i), dk(r.c, 0.42), 0);
    if (r.moss) { const M: P2[] = [[-W, -H * 1.4], [W, -H * 1.4], [W * 0.5, -H * 0.8]]; for (let i = 0; i <= 8; i++) M.push([W * (0.42 - 0.105 * i), -H * (0.72 + (i % 2 ? -0.1 : 0.06))]); p.poly(M, "#6fae4c", 8); }
    const c0 = (hh(r.s, 70) - 0.5) * W * 0.4; p.stroke([[c0, -H * 1.1], [c0 + 16, -H * 0.76], [c0 - 12, -H * 0.6], [c0 + 10, -H * 0.42]], 7 / k ** 0.5, dk(r.c, 0.62)); p.stroke([[-W * 0.5, -H * 0.34], [-W * 0.3, -H * 0.3], [-W * 0.22, -H * 0.16]], 6 / k ** 0.5, dk(r.c, 0.62)); });
  if (r.shell) { const S: P2[] = []; for (let i = 0; i <= 44; i++) { const a = i * 0.36, q = 46 * (1 - i / 50); S.push([W * 0.17 + q * Math.cos(a), -H * 0.42 + q * Math.sin(a)]); } p.ell(W * 0.17, -H * 0.42, 54, 52, "#fff3de", 9); p.stroke(S, 7, BROWN); }
  p.poly(P, null, ol / k ** 0.6); g.restore();
};

// ---------------- animals ----------------
/** the robin that lives on his rock; feet at (x, y), lk = where it looks -1..1, sing = beak open, w = wings 0..1 (up) */
export const robinP = (p: Pen, x: number, y: number, k: number, lk = 1, sing = 0, w = 0, blink = false) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(k * (lk < 0 ? -1 : 1), k);
  for (const u of [-9, 9]) p.stroke([[u, -22], [u, 0], [u + 9, 0]], 6); p.poly([[-34, -44], [-84, -62], [-78, -40], [-30, -26]], "#6e4a3c", 9);
  p.ell(0, -48, 44, 38, "#8a5f4a", 10); p.poly([...bow([12, -90], [58, -70], [42, -30]), ...bow([42, -30], [20, -14], [0, -18]), ...bow([0, -18], [10, -50], [12, -90])], "#e8562c", 0); p.ell(18, -82, 31, 29, "#8a5f4a", 10); p.poly([...bow([20, -100], [52, -92], [46, -62]), [18, -60]], "#e8562c", 0);
  if (blink) p.stroke([[14, -88], [32, -88]], 6); else { p.ell(24, -89, 10, 11, "#ffffff", 4); p.dot(27, -88, 5); } p.poly([[45, -92], [72, -84 - 10 * sing], [46, -82]], GOLD, 6); if (sing > 0.2) p.poly([[45, -82], [68, -72 + 6 * sing], [44, -74]], GOLD, 6);
  if (w > 0.05) p.poly([[-4, -62], [-40, -80 - 90 * w], [-70, -70 - 80 * w], [-36, -40]], "#6e4a3c", 9); else p.poly([[2, -64], [-44, -56], [-50, -36], [-6, -30]], "#6e4a3c", 7); g.restore(); };
/** a sheep; w = steps, lk = head to -1..1, wow = staring */
export const sheepP = (p: Pen, x: number, y: number, k: number, st: number, lk: number, chew: number, wow = false) => {
  const g = p.g; g.save(); g.translate(x, y); g.scale(k, k); for (const [u, d] of [[-90, 0], [-40, 0.5], [50, 0.5], [100, 0]]) { const s = 22 * Math.sin((st + d) * 6.283); p.stroke([[u, -120], [u + s, -12]], 34, INK); p.stroke([[u, -120], [u + s, -30]], 13, "#4e4372"); }
  const B: P2[] = [[-120, -190], [-80, -260], [0, -290], [90, -270], [150, -210], [150, -150], [90, -110], [0, -100], [-90, -120]]; for (const [a, b] of B) p.ell(a, b, 66, 56, CREAM, 14); for (const [a, b] of B) p.ell(a, b, 60, 50, CREAM, 0); p.ell(10, -195, 150, 84, CREAM, 0); for (const [a, b] of [[-90, -114], [0, -96], [90, -104], [148, -138]]) p.ell(a + 4, b + 14, 48, 24, "#e6d3c4", 0); p.stroke(bow([10, -160], [40, -130], [80, -156]), 7, LILAC);
  const hx = -160 + 8 * lk, hy = -236 + 5 * chew; for (const s of [-1, 1]) p.ell(hx + s * 70, hy - 14 - (wow ? 12 : 0), 34, 16, "#4e4372", 11); p.ell(hx, hy, 60, 78, "#4e4372", 14); p.ell(hx, hy - 68, 54, 32, CREAM, 11); for (const s of [-1, 1]) { p.ell(hx + s * 25, hy - 12, wow ? 23 : 18, wow ? 26 : 19, "#ffffff", 6); p.dot(hx + s * 25 + lk * 9, hy - 10, wow ? 6 : 9); } if (wow) p.ell(hx, hy + 44, 15, 18, "#6a1a30", 6); else p.stroke([[hx - 18, hy + 38 + 5 * chew], [hx + 6, hy + 45 - 5 * chew], [hx + 20, hy + 36]], 7, CREAM); g.restore(); };
/** the dog, nose to the right; st = steps, w = tail, tongue = happy */
export const dogP = (p: Pen, x: number, y: number, k: number, st: number, w: number, up = 0) => {
  const g = p.g, C = "#e8b070", D = "#a4532c"; g.save(); g.translate(x, y); g.scale(k, k); p.stroke([[-92, -110], [-140, -150 - 20 * w], [-150, -200 - 20 * w]], 38, INK); p.stroke([[-92, -110], [-140, -150 - 20 * w], [-150, -200 - 20 * w]], 17, C);
  for (const [u, d] of [[-74, 0.5], [66, 0]]) { const s = 34 * Math.sin((st + d) * 6.283); p.stroke([[u, -80], [u + s, -8]], 40, INK); p.stroke([[u, -80], [u + s, -10]], 18, D); } p.poly([...bow([-100, -120], [-60, -160], [40, -150]), ...bow([40, -150], [100, -150], [100, -96]), ...bow([100, -96], [60, -50], [-20, -62]), ...bow([-20, -62], [-110, -50], [-100, -120])], C, 14); p.ell(-30, -120, 34, 24, D, 0);
  for (const [u, d] of [[-60, 0], [80, 0.5]]) { const s = 34 * Math.sin((st + d) * 6.283); p.stroke([[u, -80], [u + s, -8]], 40, INK); p.stroke([[u, -80], [u + s, -10]], 18, C); }
  g.translate(104, -160 - up); g.rotate(-0.12 - up * 0.004 + 0.06 * w); p.ell(0, 0, 62, 56, C, 14); p.ell(48, 16, 40, 28, CREAM, 12); p.ell(82, 2, 15, 12, INK, 0); p.poly([[-40, -40], [-84, -10], [-70, 44], [-30, 10]], D, 12); p.ell(10, -14, 17, 19, "#ffffff", 7); p.dot(15, -12, 9); p.stroke(bow([30, 32], [54, 44], [78, 26]), 7); p.poly([[42, 38], [66, 36], [64, 66 + 8 * w], [46, 66 + 8 * w]], "#f0776e", 7); g.restore(); };
/** a goose, beak to the right */
export const gooseP = (p: Pen, x: number, y: number, k: number, st: number, honk: number) => { const g = p.g; g.save(); g.translate(x, y); g.scale(k, k); for (const d of [0, 0.5]) { const s = 20 * Math.sin((st + d) * 6.283); p.stroke([[-6, -60], [s, -6], [s + 22, -6]], 13, INK); p.stroke([[-6, -60], [s, -6], [s + 20, -6]], 5, GOLD); } p.poly([...bow([-96, -130], [-60, -170], [30, -150]), ...bow([30, -150], [70, -120], [40, -70]), ...bow([40, -70], [-60, -40], [-96, -130])], "#ffffff", 13); const nx = 60 + 34 * honk, ny = -236 + 40 * honk; p.stroke([[34, -120], [56, -180], [nx, ny]], 50, INK); p.stroke([[34, -120], [56, -180], [nx, ny]], 26, "#ffffff"); p.ell(nx, ny, 32, 28, "#ffffff", 12); p.poly([[nx + 24, ny - 12], [nx + 76, ny - 4 - 12 * honk], [nx + 26, ny + 6]], GOLD, 9); if (honk > 0.2) p.poly([[nx + 22, ny + 4], [nx + 64, ny + 16 + 8 * honk], [nx + 18, ny + 16]], GOLD, 8); p.dot(nx + 6, ny - 6, 6); p.poly([[-80, -124], [-10, -134], [16, -104], [-50, -84]], STEEL, 9); g.restore(); };

// ---------------- tools: drawn round the grip at (0, 0), the handle along y ----------------
const pole = (p: Pen, y0: number, y1: number, w: number, c = WOOD) => { p.stroke([[0, y0], [0, y1]], w + 18, INK); p.stroke([[0, y0], [0, y1]], w, c); };
export const TOOL: Record<string, (p: Pen) => void> = {
  cane: (p) => { p.stroke([[0, 310], [0, -46], [-26, -76], [-56, -60]], 32, INK); p.stroke([[0, 308], [0, -46], [-26, -76], [-56, -60]], 15, BROWN); },
  crook: (p) => { p.stroke([[0, 330], [0, -230], ...bow([0, -230], [4, -320], [-46, -318]), ...bow([-46, -318], [-90, -310], [-76, -256])], 34, INK); p.stroke([[0, 330], [0, -230], ...bow([0, -230], [4, -320], [-46, -318]), ...bow([-46, -318], [-90, -310], [-76, -256])], 16, WOOD); },
  staff: (p) => { pole(p, 300, -210, 16, BROWN); },
  fork: (p) => { pole(p, 300, -150, 15); p.stroke([[-44, -262], [-44, -170], [44, -170], [44, -262]], 26, INK); p.stroke([[0, -160], [0, -262]], 26, INK); p.stroke([[-44, -262], [-44, -170], [44, -170], [44, -262]], 9, STEEL); p.stroke([[0, -160], [0, -262]], 9, STEEL); },
  hammer: (p) => { pole(p, 60, -130, 17); p.poly([[-70, -200], [70, -200], [70, -120], [-70, -120]], STEEL, 14); p.poly([[-70, -200], [-30, -200], [-30, -120], [-70, -120]], LILAC, 0); },
  mallet: (p) => { pole(p, 50, -110, 17); p.poly([[-76, -204], [76, -204], [76, -104], [-76, -104]], BROWN, 14); for (const u of [-44, 44]) p.stroke([[u, -198], [u, -110]], 7); },
  /** the bricklayer's trowel: a wooden handle, a steel blade that points up */
  trowel: (p) => { pole(p, 44, -40, 26, RED); p.stroke([[0, -40], [0, -76], [-14, -92]], 26, INK); p.stroke([[0, -40], [0, -76], [-14, -92]], 9, STEEL); { const B: P2[] = [[-60, -96], [52, -96], [26, -200], [-4, -246], [-34, -200]]; p.poly(B, STEEL, 0); p.clip(B, () => p.poly([[-90, -80], [-4, -80], [-4, -260], [-90, -260]], LILAC, 0)); p.poly(B, null, 14); } },
  stick: (p) => { pole(p, 30, -190, 13, WOOD); },
  pin: (p) => { p.stroke([[0, 90], [0, -190]], 34, INK); p.stroke([[0, 88], [0, -188]], 16, BROWN); p.poly([[-32, -160], [32, -160], [32, -30], [-32, -30]], WOOD, 13); },
  broom: (p) => { pole(p, -270, 160, 15); p.poly([[-34, 160], [34, 160], [66, 280], [-66, 280]], "#e8b84a", 13); for (const u of [-30, 0, 30]) p.stroke([[u * 0.6, 190], [u, 272]], 6, BROWN); p.poly([[-38, 168], [38, 168], [42, 190], [-42, 190]], RED, 9); },
  quill: (p) => { p.stroke([[0, 70], [0, -40]], 16, INK); p.poly([...bow([0, 10], [-50, -90], [10, -220]), ...bow([10, -220], [54, -120], [0, 10])], "#ffffff", 11); p.stroke([[0, 20], [8, -190]], 6, LILAC); },
  glass: (p) => { p.stroke([[0, 40], [0, -36]], 22, INK); p.stroke([[0, 40], [0, -36]], 8, GOLD); p.ell(0, -82, 46, 46, "#cfe4fb", 14); p.arc(0, -82, 46, 46, 0, 360, 6, GOLD); p.arc(0, -82, 28, 28, 200, 270, 8, "#ffffff"); },
  fan: (p) => { const F: P2[] = [[0, 10]]; for (let i = 0; i <= 10; i++) { const a = -Math.PI * (0.16 + 0.068 * i); F.push([170 * Math.cos(a), 170 * Math.sin(a) - (i % 2 ? 8 : 0)]); } p.poly(F, CREAM, 13); for (let i = 1; i < 10; i++) { const a = -Math.PI * (0.16 + 0.068 * i); p.stroke([[20 * Math.cos(a), 20 * Math.sin(a)], [156 * Math.cos(a), 156 * Math.sin(a)]], 5, RED); } p.ell(0, 6, 13, 13, GOLD, 8); },
  hanky: (p) => { p.poly([[-10, -8], ...bow([-10, -8], [-60, 40], [-46, 120]), [-6, 96], [30, 128], ...bow([30, 128], [54, 40], [12, -8])], "#ffffff", 12); p.stroke([[0, 10], [-10, 90]], 6, LILAC); },
  needles: (p) => { p.stroke([[-20, 30], [30, -110]], 17, INK); p.stroke([[-20, 30], [30, -110]], 6, STEEL); p.ell(32, -116, 11, 11, RED, 7); },
  bucket: (p) => { p.stroke(bow([-52, 52], [0, -36], [52, 52]), 17, INK); p.stroke(bow([-52, 52], [0, -36], [52, 52]), 6, STEEL); p.poly([[-60, 50], [60, 50], [44, 160], [-44, 160]], WOOD, 14); p.stroke([[-54, 84], [54, 84]], 13, STEEL); p.stroke([[-48, 130], [48, 130]], 13, STEEL); p.ell(0, 50, 60, 13, STEEL, 11); },
  basket: (p) => { p.stroke(bow([-70, 60], [0, -70], [70, 60]), 24, INK); p.stroke(bow([-70, 60], [0, -70], [70, 60]), 10, WOOD); p.poly([[-86, 56], [86, 56], [66, 150], [-66, 150]], "#e8b070", 14); for (const y of [84, 116]) p.stroke([[-80 + (y - 56) * 0.2, y], [80 - (y - 56) * 0.2, y]], 7, BROWN); p.poly([[-92, 48], [92, 48], [92, 66], [-92, 66]], WOOD, 11); },
  letter: (p) => { p.poly([[-84, -60], [84, -60], [84, 50], [-84, 50]], CREAM, 12); p.stroke([[-78, -54], [0, 12], [78, -54]], 7); p.ell(0, 12, 19, 19, RED, 8); },
  list: (p) => { p.poly([[-62, -200], [62, -200], [62, 40], [-62, 40]], CREAM, 12); for (let i = 0; i < 6; i++) p.stroke([[-40, -172 + i * 30], [i % 2 ? 24 : 40, -172 + i * 30]], 8, VIOLET); },
  tape: (p) => { p.poly([[-24, -190], [24, -190], [24, 150], [-24, 150]], GOLD, 11); for (let i = 0; i < 9; i++) p.stroke([[-24, -160 + i * 36], [i % 2 ? 0 : 10, -160 + i * 36]], 6); },
};
export const mixT = mixC;
