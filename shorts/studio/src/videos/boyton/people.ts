// Everybody in the film of Paul Boyton (1874) and the things they hold.
import { bow, INKH as INK, P2 } from "./hands";
import { dk, Held, Look, lt } from "./folk";
import { cloth, Pen } from "./toon";

const NAVY = cloth("#2c3a66", "pin"), TWEED = cloth("#8a5a3a", "tweed"), OLIVE = cloth("#6e7040", "plaid"), CHAR = cloth("#474055", "wool"), CANVAS = cloth("#d8bd86", "canvas"), KHAKI = cloth("#a8a070", "canvas"), DEN = cloth("#46659a", "denim"), DEN2 = cloth("#7a5240", "denim"), BLUE = cloth("#27406e", "wool"), HAIR = cloth("#2a1c22", "wool"), GREY = cloth("#8d8798", "wool"), FELT = cloth("#3a2c38", "wool"), WINE = cloth("#8c2f42", "wool"), TEAL = cloth("#2f6e70", "wool");
cloth("#4a3a30", "wool"); cloth("#b0563a", "plaid"); cloth("#c9b48c", "wool");
const GOLD = "#ffc81a", CREAM = "#fff3de";
const LK = (k: string, o: Partial<Look>): Look => ({ k, hair: "#4e3a34", hk: "crop", cut: "suit", c: CHAR, mod: true, shoe: "#3a2420", legs: CHAR, shirt: "#fffaf0", zest: 1.2, ...o });

// ---------------- Paul Boyton ----------------
const RUBB = "#c08a4c"; // raw gum rubber: it stands out against the blue sea
/** the rubber suit: hood, steel belt, two orange tubes to blow through */
export const PAUL = LK("pau", { cut: "rubber", c: RUBB, legs: RUBB, rub: RUBB, shoe: "#5a3426", skin: "#f8d5b6", nose: "#b5714f", hair: "#4a2a1c", mous: "#4a2a1c", goat: "#4a2a1c", iris: "#2f7a8a", W: 1.1, zest: 1.25 });
/** hood pushed back: his hair shows */
export const PAULH: Look = { ...PAUL, rub: undefined, hk: "part" };
// ---------------- on the steamer ----------------
export const CAP = LK("cap", { cut: "jacket", dbl: true, c: BLUE, legs: BLUE, hat: "cap", capk: "peak", hc: "#fff3de", hb: GOLD, badge: GOLD, beard: "#f1ecf2", hair: "#f1ecf2", old: true, rosy: true, W: 1.16, belly: 18, iris: "#4a6f9a", epau: GOLD, zest: 1.35 });
export const SAI1 = LK("sa1", { cut: "jacket", c: cloth("#3b5a94", "wool"), legs: "#f4ead8", scarf: "#c2402e", hat: "cap", capk: "sailor", hc: "#fff8ea", hair: "#d98a3c", freck: true, W: 0.94, iris: "#4a7a4a", zest: 1.35 });
export const SAI2 = LK("sa2", { cut: "jacket", c: cloth("#c2483a", "wool"), legs: BLUE, hat: "knit", hc: cloth("#2f6e70", "wool"), hb: CREAM, skin: "#8a5836", nose: "#40200f", hair: HAIR, beard: "#2a1c22", W: 1.12, belly: 8, iris: "#4a2818", zest: 1.35 });
export const SAI3 = LK("sa3", { cut: "vest", c: OLIVE, legs: DEN, shirt: "#e9dcc0", scarf: "#d99a2c", hat: "cap", capk: "sailor", hc: "#3b4a74", hair: "#2a1c22", mous: "#2a1c22", W: 0.98, hs: [0.95, 1.05], iris: "#5a3a20", zest: 1.35 });
export const LADY = LK("lad", { cut: "gown", c: TEAL, c2: CREAM, skirt: TEAL, hat: "bonnet", hc: "#e9c86a", hb: WINE, hair: "#7a3f1c", hk: "long", rosy: true, W: 0.92, iris: "#3f7a8a", zest: 1.35, shoe: "#5a2a30" });
export const GENT = LK("gen", { c: WINE, vest: "#f2d9a0", tie: "#3a3450", legs: CHAR, hat: "top", hc: "#3a3450", hb: WINE, mous: "#a4532c", hair: "#a4532c", hk: "part", specs: true, W: 1.0, hs: [0.94, 1.06], zest: 1.35 });
export const BOY = LK("boy", { cut: "jacket", c: "#3b5a94", legs: "#3b5a94", hat: "cap", capk: "sailor", hc: "#fff8ea", hair: "#c4501f", freck: true, W: 0.86, scale: 0.72, hs: [1.06, 1.02], iris: "#4a7a4a", zest: 1.35 });
// ---------------- the Irish village ----------------
export const FISH = LK("fis", { cut: "smock", c: cloth("#d9a03c", "canvas"), legs: DEN2, hat: "round", hc: "#d9a03c", hb: "#8a5a24", beard: "#a4532c", hair: "#a4532c", W: 1.1, rosy: true, iris: "#4a7a9a", zest: 1.35 });
export const SHAWL = LK("shw", { cut: "gown", c: cloth("#7a4a5a", "wool"), c2: CREAM, skirt: cloth("#b8483a", "wool"), apron: "#f4ead8", scarf: cloth("#3f7a5a", "plaid"), hat: "mob", hc: "#fff8ea", hair: "#c9c0cc", old: true, rosy: true, W: 1.04, iris: "#3f7a5a", zest: 1.35 });
export const LASS = LK("las", { cut: "gown", c: cloth("#3f7a5a", "wool"), c2: CREAM, skirt: cloth("#3f6a8a", "plaid"), hair: "#d2581f", hk: "braids", freck: true, W: 0.86, scale: 0.78, hs: [1.04, 1.02], iris: "#3f8a5a", zest: 1.35 });
export const FARM = LK("far", { cut: "vest", c: TWEED, legs: DEN2, shirt: "#dfe6f4", hat: "cap", capk: "flat", hc: OLIVE, hair: "#4e3a34", W: 0.96, hs: [0.95, 1.05], iris: "#4a7a4a", zest: 1.35 });
export const GRAN = LK("gra", { c: GREY, vest: "#6e5a4a", tie: "#3a6a4a", legs: "#5a5068", hat: "derby", hc: "#4a3a30", hb: "#3a6a4a", beard: "#e6dfe6", hair: "#e6dfe6", old: true, W: 1.05, belly: 12, zest: 1.35 });
export const CLERK = LK("clk", { cut: "vest", c: "#3f6a5a", legs: CHAR, shirt: "#fffaf0", tie: "#c2402e", hair: "#3a2420", hk: "part", specs: true, W: 0.94, hs: [0.94, 1.06], iris: "#5a3a20", zest: 1.35 });
/** shipwrecked passengers in the same rubber suits */
export const NOWP: Look = { ...PAUL, k: "sh1", mous: undefined, goat: undefined, hair: "#d98a3c", freck: true, iris: "#4a7a4a", W: 0.98 }, NOWQ: Look = { ...PAUL, k: "sh2", goat: undefined, mous: "#c8c0cc", hair: "#c8c0cc", old: true, W: 1.14 }, NOWR: Look = { ...PAUL, k: "sh3", mous: undefined, goat: undefined, skin: "#a86e48", nose: "#532a1a", hair: HAIR };
// ---------------- today: crew in orange suits ----------------
const ORA = "#f2702a";
export const NOW1 = LK("nw1", { cut: "rubber", c: ORA, c2: "#ffffff", legs: ORA, rub: ORA, shoe: "#3a3450", skin: "#a86e48", nose: "#532a1a", hair: HAIR, iris: "#4a2818", W: 1.0, zest: 1.35 });
export const NOW2 = LK("nw2", { cut: "rubber", c: ORA, c2: "#ffffff", legs: ORA, rub: ORA, shoe: "#3a3450", hair: "#d9a05c", mous: "#d9a05c", W: 1.16, belly: 10, iris: "#4a7a9a", zest: 1.35 });
export const NOW4: Look = { ...NOW1, k: "nw4", skin: undefined, nose: undefined, hair: "#c4501f", freck: true, iris: "#3f8a5a" };
export const NOW3 = LK("nw3", { cut: "jacket", c: cloth("#2f6fb0", "wool"), legs: DEN, hat: "helm", hc: "#ffffff", hair: "#7a3f1c", hk: "long", rosy: true, W: 0.92, iris: "#3f7a5a", zest: 1.35 });

// ---------------- tools: drawn round the fist at (0, 0), handle along y ----------------
const lanternP = (p: Pen) => { p.stroke(bow([-34, 74], [0, -46], [34, 74]), 15, INK); p.stroke(bow([-34, 74], [0, -46], [34, 74]), 6, "#c8a04c"); p.poly([[-30, 66], [30, 66], [22, 46], [-22, 46]], "#a86f30", 9); const g = p.g, q = g.createRadialGradient(0, 112, 4, 0, 112, 46); q.addColorStop(0, "#fffbe0"); q.addColorStop(0.5, "#ffd65a"); q.addColorStop(1, "#f29a2c"); p.poly([[-27, 68], [27, 68], ...bow([27, 68], [48, 112], [27, 152]), [-27, 152], ...bow([-27, 152], [-48, 112], [-27, 68])], INK, 12); p.path([[-25, 70], [25, 70], ...bow([25, 70], [42, 112], [25, 150]), [-25, 150], ...bow([-25, 150], [-42, 112], [-25, 70])], true); g.fillStyle = q; g.fill(); p.stroke([[0, 70], [0, 150]], 6, "#8a5426"); p.poly([[-36, 150], [36, 150], [40, 178], [-40, 178]], "#a86f30", 10); };
const pickP = (p: Pen) => { p.stroke([[0, 110], [0, -190]], 32, INK); p.stroke([[0, 110], [0, -190]], 15, "#b87a4a"); p.poly([...bow([-120, -150], [-20, -236], [0, -214]), ...bow([0, -214], [20, -236], [120, -150]), ...bow([120, -150], [30, -184], [0, -170]), ...bow([0, -170], [-30, -184], [-120, -150])], "#aab2c8", 12); };
const phoneP = (p: Pen) => { p.stroke([[0, 62], [0, -26]], 46, INK); p.stroke([[0, 62], [0, -26]], 26, "#3a3450"); p.poly([[-26, -24], [26, -24], [38, -62], [-38, -62]], "#3a3450", 10); p.stroke([[-24, -30], [24, -30]], 7, "#c98a3c"); };
const caneP = (p: Pen) => { p.stroke([[0, -30], [0, 260]], 26, INK); p.stroke([[0, -30], [0, 260]], 11, "#5a3424"); p.ell(0, -42, 20, 20, "#ffc81a", 10); };
const needleP = (p: Pen) => { p.stroke([[0, 20], [0, -70]], 15, INK); p.stroke([[0, 20], [0, -70]], 6, "#dfe6f4"); };
const medalP = (p: Pen) => { p.poly([[-20, -60], [20, -60], [14, 26], [-14, 26]], "#c2402e", 9); p.stroke([[0, -56], [0, 24]], 9, "#ffffff"); p.ell(0, 54, 34, 34, GOLD, 11); p.ell(0, 54, 19, 19, "#e0991c", 5); };
const stampP = (p: Pen) => { p.stroke([[0, -50], [0, 34]], 36, INK); p.stroke([[0, -50], [0, 34]], 19, "#a4532c"); p.ell(0, -58, 22, 20, "#a4532c", 10); p.poly([[-44, 34], [44, 34], [44, 62], [-44, 62]], "#5a3424", 11); };
const ropeP = (p: Pen) => { p.stroke([[0, -360], [0, 330]], 28, INK); p.stroke([[0, -360], [0, 330]], 13, "#d8b070"); for (let y = -350; y < 330; y += 22) p.stroke([[-5, y], [6, y + 9]], 4, "#8a5a30"); };
/** a telegram: paper held at its lower edge */
const paperP = (p: Pen) => { p.poly([[-86, -150], [86, -158], [92, 16], [-80, 24]], "#fff3de", 12); p.poly([[-70, -138], [70, -144], [71, -112], [-69, -106]], "#d9a04c", 0); for (const y of [-84, -56, -28]) p.stroke([[-60, y], [56 + (y % 3) * 12, y - 4]], 9, "#a89ab4"); };
const cupP = (p: Pen) => { p.poly([[-26, -40], [26, -40], [22, 24], [-22, 24]], "#f4ead8", 10); p.stroke([[-22, -20], [22, -20]], 8, "#3b5a94"); };
export const TOOL: Record<string, Held["d"]> = { lantern: lanternP, pick: pickP, phone: phoneP, cane: caneP, needle: needleP, medal: medalP, stamp: stampP, rope: ropeP, paper: paperP, cup: cupP };
void [lt, KHAKI, CANVAS, NAVY, FELT];
