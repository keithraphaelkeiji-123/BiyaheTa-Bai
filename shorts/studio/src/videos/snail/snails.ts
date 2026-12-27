// The snails, and the machine full of them: 24 zinc bowls in a wooden frame, one glued snail and one letter each.
import { Pen, mix } from "./toon";
import { bow, P2, INKH } from "./hands";
export type SMood = "happy" | "wow" | "sleep" | "love" | "sly";
export type SnailO = { mood?: SMood; c?: string; shell?: string; ph?: number; look?: P2; flip?: boolean; blink?: boolean; hat?: boolean; /** 0..1: the hat lifted in greeting */ tip?: number };
export const SHELLS = ["#d9352c", "#ffc81a", "#3f8f6a", "#4f62a8", "#d9803c"];
/** one snail, foot on (x, y), looking right; s = 1 is 340 wide. ph = 0..1 of its own slow wobble */
export const snail = (p: Pen, x: number, y: number, s: number, o: SnailO = {}) => {
  const g = p.g, m = o.mood ?? "happy", w = Math.sin((o.ph ?? 0) * 6.283), c = o.c ?? "#f2c9a0", sh = o.shell ?? SHELLS[0], up = m === "wow" ? 1.35 : m === "sleep" ? 0.55 : 1, L = o.look ?? [0.6, 0];
  g.save(); g.translate(x, y); g.scale(o.flip ? -s : s, s);
  const hx = 118 + 5 * w, hy = -112 - (m === "wow" ? 24 : 0) + (m === "sleep" ? 34 : 0) + 3 * w;
  const B: P2[] = [[-190 - 6 * w, 0], ...bow([-190 - 6 * w, 0], [-120, -44], [10, -44], 8), ...bow([56, -56], [66, hy + 6], [hx - 26, hy - 34], 8), ...bow([hx, hy - 52], [hx + 62, hy - 34], [hx + 50, hy + 22], 8), ...bow([hx + 30, hy + 56], [128, -30], [158, 0], 8)];
  const eyes: [number, number][] = [[hx - 6, hy - 92 * up], [hx + 62 + 3 * w, hy - 80 * up]];
  for (const [i, [ex, ey]] of eyes.entries()) { const a: P2 = [hx - 4 + 34 * i, hy - 34]; p.stroke([a, [ex, ey]], 34, INKH); p.stroke([a, [ex, ey]], 14, c); }
  p.poly(B, c, 15); p.stroke([[-150, -12], [140, -12]], 7, mix(c, "#a4532c", 0.4));
  p.ell(-44, -118 + 2 * w, 108, 102, sh, 16); p.ell(-14, -96 + 2 * w, 66, 60, mix(sh, "#ffffff", 0.16), 0);
  const sp: P2[] = Array.from({ length: 26 }, (_, i) => { const a = 0.5 + i * 0.46, r = 86 - i * 3.1; return [-44 + r * Math.cos(a), -118 + 2 * w + r * 0.94 * Math.sin(a)]; }); p.stroke(sp, 11, mix(sh, "#1e1226", 0.55)); p.stroke([[-104, -176], [-78, -196]], 13, "#fff3de");
  for (const [ex, ey] of eyes) { const r = m === "wow" ? 36 : 31; p.ell(ex, ey, r, r, "#ffffff", 11); if (m === "sleep" || o.blink) { p.ell(ex, ey, r - 5, r - 5, c, 0); p.stroke([[ex - 20, ey + 4], [ex + 20, ey + 4]], 8); } else { p.dot(ex + L[0] * 13, ey + L[1] * 13, m === "wow" ? 8 : 12); if (m === "love" || m === "sly") { p.poly([[ex - r, ey - 6], ...bow([ex - r + 2, ey - 12], [ex, ey - r - 14], [ex + r - 2, ey - 12]), [ex + r, ey - (m === "sly" ? 2 : 6)]], c, 0); p.stroke([[ex - r + 4, ey - 6], [ex + r - 4, ey - (m === "sly" ? 2 : 6)]], 8); } } }
  if (m === "wow") p.ell(hx + 26, hy + 6, 13, 18, "#6a1a30", 8); else if (m === "sleep") p.stroke([[hx + 12, hy + 8], [hx + 40, hy + 8]], 8); else p.stroke(bow([hx + 2, hy], [hx + 26, hy + 26], [hx + 48, hy - 6], 8), 9);
  p.ell(hx - 8, hy + 10, 11, 7, "#f08a7a", 0);
  if (o.hat) { g.translate(hx + 28 + 40 * (o.tip ?? 0), hy - 116 - 60 * (o.tip ?? 0)); g.rotate(0.12 + 0.03 * w + 0.5 * (o.tip ?? 0)); g.scale(0.62, 0.62); p.poly([[-70, -10], [-62, -150], [70, -170], [76, -10]], "#372c52", 20); p.poly([[-70, -14], [76, -14], [74, -52], [-68, -52]], "#ffc81a", 10); p.poly([[-130, -14], [130, -14], [120, 12], [-120, 12]], "#372c52", 18); }
  g.restore();
};
/** 24 letters: the French of 1850 did without K and W */
export const ABC = "ABCDEFGHIJLMNOPQRSTUVXYZ";
export const MW = 1160, MH = 1300;
/** where the bowl of a letter sits in the drawing */
export const bowlAt = (ch: string): P2 => { const i = Math.max(0, ABC.indexOf(ch)); return [190 + (i % 6) * 156, 196 + Math.floor(i / 6) * 196]; };
export const zinc = (p: Pen, x: number, y: number, s: number, hot: boolean, body: () => void) => { p.ell(x, y, 66 * s, 24 * s, hot ? "#ffe48a" : "#8d83a8", 9 * s + 2); body(); const P: P2[] = [...bow([x - 66 * s, y], [x, y + 48 * s], [x + 66 * s, y], 10), ...bow([x + 48 * s, y + 46 * s], [x, y + 74 * s], [x - 48 * s, y + 46 * s], 10)]; p.poly(P, hot ? "#ffc81a" : "#c8c0da", 9 * s + 2); p.stroke([[x - 36 * s, y + 28 * s], [x - 30 * s, y + 46 * s]], 6 * s, "#ffffff"); };
export const machineD = (ph: number, hot: string, mood: SMood = "happy") => (p: Pen) => {
  const W1 = "#a4532c", W2 = "#c98a5c", CU = "#d9803c";
  for (const x of [120, 1040]) { p.poly([[x - 32, 860], [x + 32, 860], [x + 24, 1290], [x - 24, 1290]], "#6e3426", 14); } p.poly([[110, 1090], [1050, 1090], [1050, 1130], [110, 1130]], "#6e3426", 13);
  p.poly([[70, 70], [1090, 70], [1110, 900], [50, 900]], W1, 18); p.poly([[104, 104], [1056, 104], [1070, 866], [90, 866]], "#4e2a30", 9);
  for (let r = 0; r < 4; r++) { const y = 236 + r * 196; p.poly([[92, y], [1068, y], [1068, y + 62], [92, y + 62]], W2, 10); }
  for (const x of [84, 1076]) { p.stroke([[x, 120], [x, 850]], 26, INKH); p.stroke([[x, 120], [x, 850]], 11, CU); for (let y = 160; y < 850; y += 98) p.ell(x, y, 19, 19, "#ffc81a", 8); }
  for (let i = 0; i < 9; i++) { p.ell(430 + i * 38, 42, 14, 34, CU, 9); } p.stroke([[420, 42], [300, 42], [260, 70]], 13, CU); p.stroke([[744, 42], [860, 42], [900, 70]], 13, CU);
  ABC.split("").forEach((ch, i) => { const [x, y] = bowlAt(ch), h = hot.includes(ch), u = (((ph / 8 + i * 0.37) % 1) + 1) % 1;
    zinc(p, x, y, 1, h, () => snail(p, x - 4, y + 18, 0.4, { mood: h ? "wow" : mood === "happy" && (i * 7) % 11 === 3 ? "sleep" : mood, shell: SHELLS[(i * 3) % 5], ph: u, blink: (ph + i * 3) % 23 === 0, look: [Math.sin(i + ph * 0.8), 0.3 * Math.cos(i * 2 + ph * 0.8)], flip: false }));
    p.poly([[x - 32, y + 58], [x + 32, y + 58], [x + 32, y + 104], [x - 32, y + 104]], h ? "#ffc81a" : "#fff3de", 8); p.g.fillStyle = INKH; p.g.textAlign = "center"; p.g.textBaseline = "middle"; p.g.font = "bold 44px sans-serif"; p.g.fillText(ch, x, y + 83); });
};
