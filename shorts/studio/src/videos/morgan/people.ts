// Everybody in the film of Garrett Morgan (Cleveland, 1916) and the things they hold.
import { bow, INKH as INK, P2 } from "./hands";
import { dk, Held, Look, lt } from "./folk";
import { cloth, Pen } from "./toon";

const NAVY = cloth("#2c3a66", "pin"), TWEED = cloth("#8a5a3a", "tweed"), OLIVE = cloth("#6e7040", "plaid"), CHAR = cloth("#474055", "wool"), CANVAS = cloth("#d8bd86", "canvas"), KHAKI = cloth("#a8a070", "canvas"), DEN = cloth("#46659a", "denim"), DEN2 = cloth("#7a5240", "denim"), BLUE = cloth("#27406e", "wool"), HAIR = cloth("#2a1c22", "wool"), GREY = cloth("#8d8798", "wool"), FELT = cloth("#3a2c38", "wool"), WINE = cloth("#8c2f42", "wool"), TEAL = cloth("#2f6e70", "wool");
cloth("#5a5068", "wool"); cloth("#4a3a30", "wool"); cloth("#b0563a", "plaid"); cloth("#c9b48c", "wool");
const GOLD = "#ffc81a", CREAM = "#fff3de";
const LK = (k: string, o: Partial<Look>): Look => ({ k, hair: "#4e3a34", hk: "crop", cut: "suit", c: CHAR, mod: true, shoe: "#3a2420", legs: CHAR, shirt: "#fffaf0", zest: 1.2, ...o });

// ---------------- Garrett and his brother ----------------
const G0: Partial<Look> = { skin: "#9a6440", hair: HAIR, mous: "#2a1c22", iris: "#4a2818", nose: "#4a2618", W: 1.03, zest: 1.1 };
export const GAR = LK("gar", { ...G0, c: NAVY, vest: cloth("#b8862f", "wool"), tie: "#c2402e", legs: NAVY, hat: "derby", hc: FELT, hb: "#c2402e" });
/** in his workshop: sleeves and waistcoat */
export const GARV = LK("gar", { ...G0, cut: "vest", c: cloth("#b8862f", "wool"), shirt: "#fffaf0", legs: NAVY, scarf: undefined });
/** the helper he plays in the tent */
export const GARA = LK("gar", { ...G0, cut: "bib", c: DEN, legs: DEN, shirt: "#e8d8b8", hat: "cap", capk: "flat", hc: TWEED });
export const GARH: Look = { ...GAR, hat: undefined, hooded: CANVAS };
export const GARVH: Look = { ...GARV, hooded: CANVAS };
export const GARAH: Look = { ...GARA, hat: undefined, hooded: CANVAS };
export const FRA = LK("fra", { skin: "#84522f", hair: HAIR, iris: "#3c2016", nose: "#3e1f14", c: TWEED, vest: OLIVE, tie: "#2f6e70", legs: dk(TWEED, 0.25), hat: "cap", capk: "flat", hc: OLIVE, W: 0.96, hs: [0.95, 1.04] });
export const FRAH: Look = { ...FRA, hat: undefined, hooded: KHAKI };

// ---------------- the others ----------------
export const ACTOR = LK("act", { c: WINE, vest: "#f2d9a0", tie: "#3a3450", legs: CHAR, hat: "top", hc: "#3a3450", hb: WINE, mous: "#7a3f1c", hair: "#7a3f1c", hk: "part", iris: "#3f7a5a", rosy: true, hs: [0.94, 1.06], zest: 1.35 });
export const CHIEF = LK("chf", { cut: "jacket", dbl: true, c: BLUE, legs: BLUE, hat: "fire", hc: "#a5342c", hb: GOLD, mous: "#c8c0cc", hair: "#c8c0cc", W: 1.18, belly: 22, iris: "#4a6f9a", old: true, rosy: true, zest: 1.35 });
export const CHIEF2 = LK("ch2", { cut: "jacket", dbl: true, c: "#5a5068", legs: "#5a5068", hat: "cap", capk: "peak", hc: BLUE, badge: GOLD, beard: "#a4532c", hair: "#a4532c", W: 0.98, hs: [0.95, 1.05], iris: "#6a7a3a", zest: 1.3 });
export const COP = LK("cop", { cut: "jacket", dbl: true, long: true, c: BLUE, legs: BLUE, hat: "cap", capk: "peak", hc: BLUE, badge: GOLD, mous: "#3a2420", hair: "#3a2420", W: 1.1, belly: 10, zest: 1.3 });
export const DIG1 = LK("dg1", { cut: "bib", c: DEN, legs: DEN, shirt: "#d98a5c", hat: "cap", capk: "flat", hc: "#4a3a30", hair: "#a4532c", beard: "#a4532c", W: 1.1, iris: "#4a7a9a" });
export const DIG2 = LK("dg2", { cut: "bib", c: DEN2, legs: DEN2, shirt: "#e6ddc8", scarf: "#c2402e", hat: "round", hc: "#6a5a4a", hb: "#4a3a30", hair: "#2a1c22", hk: "curls", mous: "#2a1c22", W: 0.94, skin: "#e9c09a", iris: "#5a3a20" });
export const DIG3 = LK("dg3", { cut: "vest", c: OLIVE, legs: dk(OLIVE, 0.35), shirt: "#c8d2dc", hat: "cap", capk: "flat", hc: GREY, hair: "#d9a05c", freck: true, W: 0.9, iris: "#4a7a4a" });
export const LADY = LK("lad", { cut: "gown", c: TEAL, c2: CREAM, skirt: TEAL, hat: "straw", hc: "#e9c86a", hb: WINE, hair: "#7a3f1c", hk: "long", rosy: true, W: 0.9, iris: "#3f7a8a", zest: 1.35, shoe: "#5a2a30" });
export const LADY2 = LK("la2", { cut: "gown", c: cloth("#c86a78", "wool"), c2: CREAM, skirt: cloth("#b0566a", "wool"), hat: "straw", hc: "#fff3de", hb: TEAL, hair: HAIR, hk: "curls", skin: "#a86e48", nose: "#532a1a", iris: "#4a2818", W: 0.94, zest: 1.35, shoe: "#5a2a30" });
export const BOAT = LK("boa", { c: cloth("#c9b48c", "wool"), vest: "#fff3de", tie: "#2f6e70", legs: cloth("#c9b48c", "wool"), hat: "straw", hc: "#f0d890", hb: "#2c3a66", hair: "#d9a05c", hk: "part", W: 0.95, iris: "#4a7a9a", specs: true, zest: 1.35 });
export const OLD = LK("old", { c: GREY, vest: "#5a5068", tie: "#8c2f42", legs: "#5a5068", hat: "derby", hc: "#4a3a30", hb: "#8c2f42", beard: "#e6dfe6", hair: "#e6dfe6", old: true, W: 1.08, belly: 12, zest: 1.35 });
export const BOY = LK("boy", { cut: "vest", c: "#b0563a", legs: "#4a3a30", shirt: "#e6ddc8", hat: "cap", capk: "flat", hc: TWEED, hair: "#c4501f", freck: true, W: 0.86, scale: 0.72, hs: [1.06, 1.02], iris: "#4a7a4a", zest: 1.3 });
/** the four rescuers who go down first, and two deckhands who only ever wait on top: none of them was in the blast */
export const RES1 = LK("rs1", { cut: "jacket", c: cloth("#4f6a86", "wool"), legs: CHAR, hat: "cap", capk: "flat", hc: GREY, hair: "#c98a4c", mous: "#c98a4c", W: 1.06, iris: "#4a7a4a" });
export const RES2 = LK("rs2", { cut: "vest", c: cloth("#8c4a50", "wool"), legs: CHAR, shirt: "#e6ddc8", hat: "round", hc: "#4e5a78", hair: "#4e3a34", specs: true, W: 0.92 });
export const RES3 = LK("rs3", { cut: "jacket", c: cloth("#3f6a5a", "wool"), legs: CHAR, hat: "cap", capk: "flat", hc: GREY, hair: "#8d8798", beard: "#8d8798", W: 1.1, iris: "#4a7a9a" });
export const RES4 = LK("rs4", { cut: "vest", c: cloth("#c98a3c", "wool"), legs: DEN2, shirt: "#c8d2dc", hat: "round", hc: "#6a5a4a", hair: "#c4501f", freck: true, W: 0.92, iris: "#4a7a4a" });
export const DOCK1 = LK("dk1", { cut: "jacket", c: cloth("#3f5f7a", "tweed"), legs: CHAR, hat: "round", hc: "#8c2f42", hair: "#3a2420", beard: "#3a2420", W: 1.12, belly: 12 });
export const DOCK2 = LK("dk2", { cut: "vest", c: cloth("#b0563a", "wool"), legs: DEN2, shirt: "#dfe6f4", hat: "cap", capk: "flat", hc: NAVY, hair: "#e2b45c", W: 0.9, hs: [0.95, 1.05], iris: "#4a7a9a" });
/** saved men and medal men */
export const SAV1: Look = { ...DIG1, hat: undefined }, SAV2: Look = { ...DIG2, hat: undefined };
export const MED1 = LK("md1", { c: cloth("#5a5068", "wool"), tie: "#2c3a66", vest: "#5a5068", legs: "#5a5068", hair: "#d9a05c", mous: "#c98a4c", W: 1.08, zest: 1.3 });
export const MED2 = LK("md2", { c: TWEED, tie: "#3a5a3a", vest: TWEED, legs: TWEED, hair: "#4e3a34", hk: "part", W: 0.94, specs: true, zest: 1.3 });
export const MAYOR = LK("may", { c: CHAR, vest: "#fff3de", tie: "#8c2f42", legs: CHAR, hat: "top", hc: "#3a3450", hb: "#8c2f42", beard: "#8d7a70", hair: "#8d7a70", W: 1.18, belly: 24, scarf: undefined, zest: 1.3 });
/** today */
export const NOW1 = LK("nw1", { cut: "jacket", c: cloth("#e07a3c", "canvas"), legs: DEN, hat: "helm", hc: "#ffffff", skin: "#a86e48", nose: "#532a1a", hair: HAIR, hk: "braids", iris: "#4a2818", W: 0.92, shoe: "#5a4030", zest: 1.35, tie: undefined });
export const NOW2 = LK("nw2", { cut: "jacket", c: cloth("#3f8f8a", "wool"), legs: "#5a5068", hair: "#c9c0cc", beard: "#c9c0cc", specs: true, W: 1.08, belly: 12, shoe: "#eeeaf2", zest: 1.35 });
export const KID = LK("kid", { cut: "jacket", c: cloth("#e9b53c", "wool"), legs: DEN, skin: "#8a5836", nose: "#40200f", hair: HAIR, hk: "curls", iris: "#3c2016", W: 0.86, scale: 0.7, hs: [1.06, 1.02], shoe: "#d9453c", zest: 1.3 });

// ---------------- tools: drawn round the fist at (0, 0), handle along y ----------------
const lanternP = (p: Pen) => { p.stroke(bow([-34, 74], [0, -46], [34, 74]), 15, INK); p.stroke(bow([-34, 74], [0, -46], [34, 74]), 6, "#c8a04c"); p.poly([[-30, 66], [30, 66], [22, 46], [-22, 46]], "#a86f30", 9); const g = p.g, q = g.createRadialGradient(0, 112, 4, 0, 112, 46); q.addColorStop(0, "#fffbe0"); q.addColorStop(0.5, "#ffd65a"); q.addColorStop(1, "#f29a2c"); p.poly([[-27, 68], [27, 68], ...bow([27, 68], [48, 112], [27, 152]), [-27, 152], ...bow([-27, 152], [-48, 112], [-27, 68])], INK, 12); p.path([[-25, 70], [25, 70], ...bow([25, 70], [42, 112], [25, 150]), [-25, 150], ...bow([-25, 150], [-42, 112], [-25, 70])], true); g.fillStyle = q; g.fill(); p.stroke([[0, 70], [0, 150]], 6, "#8a5426"); p.poly([[-36, 150], [36, 150], [40, 178], [-40, 178]], "#a86f30", 10); };
const pickP = (p: Pen) => { p.stroke([[0, 110], [0, -190]], 32, INK); p.stroke([[0, 110], [0, -190]], 15, "#b87a4a"); p.poly([...bow([-120, -150], [-20, -236], [0, -214]), ...bow([0, -214], [20, -236], [120, -150]), ...bow([120, -150], [30, -184], [0, -170]), ...bow([0, -170], [-30, -184], [-120, -150])], "#aab2c8", 12); };
const phoneP = (p: Pen) => { p.stroke([[0, 62], [0, -26]], 46, INK); p.stroke([[0, 62], [0, -26]], 26, "#3a3450"); p.poly([[-26, -24], [26, -24], [38, -62], [-38, -62]], "#3a3450", 10); p.stroke([[-24, -30], [24, -30]], 7, "#c98a3c"); };
const caneP = (p: Pen) => { p.stroke([[0, -30], [0, 260]], 26, INK); p.stroke([[0, -30], [0, 260]], 11, "#5a3424"); p.ell(0, -42, 20, 20, "#ffc81a", 10); };
const needleP = (p: Pen) => { p.stroke([[0, 20], [0, -70]], 15, INK); p.stroke([[0, 20], [0, -70]], 6, "#dfe6f4"); };
const medalP = (p: Pen) => { p.poly([[-20, -60], [20, -60], [14, 26], [-14, 26]], "#c2402e", 9); p.stroke([[0, -56], [0, 24]], 9, "#ffffff"); p.ell(0, 54, 34, 34, GOLD, 11); p.ell(0, 54, 19, 19, "#e0991c", 5); };
const stampP = (p: Pen) => { p.stroke([[0, -50], [0, 34]], 36, INK); p.stroke([[0, -50], [0, 34]], 19, "#a4532c"); p.ell(0, -58, 22, 20, "#a4532c", 10); p.poly([[-44, 34], [44, 34], [44, 62], [-44, 62]], "#5a3424", 11); };
const ropeP = (p: Pen) => { p.stroke([[0, -360], [0, 330]], 28, INK); p.stroke([[0, -360], [0, 330]], 13, "#d8b070"); for (let y = -350; y < 330; y += 22) p.stroke([[-5, y], [6, y + 9]], 4, "#8a5a30"); };
/** his hood in his own hand: an empty canvas bag with its window, the neck up at the fist */
export const bagP = (p: Pen, c = CANVAS) => { const B: P2[] = [...bow([-70, 0], [-104, 130], [-84, 214]), ...bow([-84, 214], [0, 246], [84, 214]), ...bow([84, 214], [104, 130], [70, 0]), ...bow([70, 0], [0, 24], [-70, 0])]; p.poly(B, c, 13); p.poly([[-58, 74], [58, 74], [62, 160], [-62, 160]], INK, 0); p.poly([[-50, 82], [50, 82], [54, 152], [-54, 152]], "#a9c8e6", 0); p.stroke([[26, 86], [2, 148]], 10, "#ffffff"); p.g.lineWidth = 9; p.g.strokeStyle = "#c98a3c"; p.path([[-54, 78], [54, 78], [58, 156], [-58, 156]], true); p.g.stroke(); p.ell(0, 190, 20, 17, "#a86f30", 8); };
export const TOOL: Record<string, Held["d"]> = { lantern: lanternP, pick: pickP, phone: phoneP, cane: caneP, needle: needleP, medal: medalP, stamp: stampP, rope: ropeP, bag: (p) => bagP(p), bagF: (p) => bagP(p, KHAKI) };
void lt;
/** the kid of today with a paper bag for a hood */
export const KIDH: Look = { ...KID, hooded: "#c89a5c" };
