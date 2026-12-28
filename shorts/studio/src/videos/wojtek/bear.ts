// Wojtek, drawn as a flat toon card in the 600 x 1000 design space (soles on y 975), the same ink and fill style as the
// people (toon.ts Pen). Poses: stand, carry (a crate of shells), shell (a shell in his arms, like the badge), wave,
// reach (both paws up), wrestle (arms out), sit, sitBottle (the cub with his bottle), sleep (curled up), back / sitBack
// (seen from behind). The badge emblem and the pay book are drawn here too.
import { Pen, mix } from "./toon";

export type BearPose = "stand" | "carry" | "shell" | "wave" | "reach" | "wrestle" | "sit" | "sitBottle" | "sleep" | "back" | "sitBack" | "backCarry";
export type BearFace = "smile" | "grin" | "open" | "sad" | "o" | "calm" | "sleep" | "curious";
export type BearOpts = { pose: BearPose; face?: BearFace; blink?: number; look?: number; bob?: number; grey?: number; cub?: boolean; tilt?: number; wave?: number };

const INK = "#241726";
const FUR = "#93633a", FUR_D = "#74492a", FUR_L = "#b58456", MUZ = "#e0bc8e", PAD = "#4a3226";
const crate = (p: Pen, x0: number, y0: number, w: number, h: number) => {
  p.poly([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], "#77723f", 10);
  for (let i = 1; i < 3; i++) p.stroke([[x0 + 8, y0 + (h * i) / 3], [x0 + w - 8, y0 + (h * i) / 3]], 5, "#4e4a28");
  p.stroke([[x0 + w * 0.5 - 50, y0 + h * 0.5 + 14], [x0 + w * 0.5 + 50, y0 + h * 0.5 + 14]], 0.1, "#77723f");
  const g = p.g; g.fillStyle = "#ece4b4"; g.font = `bold ${Math.round(h * 0.26)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("25 PR", x0 + w / 2, y0 + h * 0.5);
  for (const sx of [x0 + 6, x0 + w - 6]) p.ell(sx, y0 + h * 0.5, 9, 22, "#c8b07a", 5);
};
export const shellDraw = (p: Pen, cx: number, y0: number, len: number, w: number, rot = 0) => {
  const g = p.g; g.save(); g.translate(cx, y0 + len / 2); g.rotate(rot); g.translate(-cx, -(y0 + len / 2));
  p.poly([[cx - w / 2, y0 + len * 0.32], [cx - w * 0.3, y0 + len * 0.08], [cx, y0], [cx + w * 0.3, y0 + len * 0.08], [cx + w / 2, y0 + len * 0.32], [cx + w / 2, y0 + len], [cx - w / 2, y0 + len]], "#d8b04a", 9);
  p.poly([[cx - w / 2, y0 + len * 0.32], [cx + w / 2, y0 + len * 0.32], [cx + w / 2, y0 + len * 0.4], [cx - w / 2, y0 + len * 0.4]], "#a8823a", 0);
  p.stroke([[cx - w * 0.28, y0 + len * 0.45], [cx - w * 0.28, y0 + len * 0.92]], 6, "#f0d888");
  g.restore();
};
/** the head: centre (cx, cy), radius r; look shifts the face sideways */
const head = (p: Pen, o: BearOpts, cx: number, cy: number, r: number, back = false) => {
  const grey = o.grey ?? 0, fur = mix(FUR, "#a89a8a", grey * 0.35), muz = mix(MUZ, "#ece8e2", grey);
  const tilt = o.tilt ?? 0, lk = (o.look ?? 0) * r * 0.16;
  const g = p.g; g.save(); g.translate(cx, cy); g.rotate(tilt); g.translate(-cx, -cy);
  for (const s of [-1, 1]) { p.ell(cx + s * r * 0.72, cy - r * 0.78, r * 0.34, r * 0.32, fur, 11); if (!back) p.ell(cx + s * r * 0.72, cy - r * 0.76, r * 0.17, r * 0.16, FUR_D, 0); }
  p.ell(cx, cy, r * 1.04, r * 0.96, fur, 12);
  if (back) { p.ell(cx, cy + r * 0.1, r * 0.6, r * 0.5, mix(fur, FUR_D, 0.4), 0); g.restore(); return; }
  p.ell(cx + lk * 0.4, cy - r * 0.05, r * 0.86, r * 0.7, mix(fur, FUR_L, 0.35), 0);
  const mx = cx + lk, my = cy + r * 0.36;
  p.ell(mx, my, r * 0.5, r * 0.4, muz, 9);
  // eyes
  const ey = cy - r * 0.12, ex = r * 0.38, f = o.face ?? "calm", shut = (o.blink ?? 0) > 0.6 || f === "sleep";
  for (const s of [-1, 1]) {
    const x = mx + s * ex;
    if (shut) p.arc(x, ey + 4, r * 0.11, r * 0.07, 10, 170, 7);
    else if (f === "grin" || f === "smile") p.arc(x, ey + 6, r * 0.12, r * 0.12, 200, 340, 8);
    else { p.ell(x, ey, r * 0.1, r * 0.12, INK, 0); p.ell(x + r * 0.035, ey - r * 0.045, r * 0.035, r * 0.035, "#ffffff", 0); }
    if (f === "sad") p.stroke([[x - s * r * 0.16, ey - r * 0.26], [x + s * r * 0.08, ey - r * 0.18]], 7);
    if (f === "curious" && s > 0) p.stroke([[x - r * 0.1, ey - r * 0.27], [x + r * 0.12, ey - r * 0.3]], 7);
  }
  // nose and mouth
  p.ell(mx, my - r * 0.14, r * 0.17, r * 0.12, INK, 0); p.ell(mx - r * 0.05, my - r * 0.18, r * 0.05, r * 0.03, "#7a6a7a", 0);
  p.stroke([[mx, my - r * 0.04], [mx, my + r * 0.08]], 6);
  if (f === "open" || f === "grin") { p.poly([[mx - r * 0.24, my + r * 0.08], [mx + r * 0.24, my + r * 0.08], [mx + r * 0.16, my + r * 0.3], [mx, my + r * 0.36], [mx - r * 0.16, my + r * 0.3]], "#5a1e22", 7); p.ell(mx, my + r * 0.27, r * 0.1, r * 0.06, "#e07a80", 0); }
  else if (f === "o") p.ell(mx, my + r * 0.18, r * 0.08, r * 0.1, "#5a1e22", 6);
  else if (f === "sad") p.arc(mx, my + r * 0.26, r * 0.16, r * 0.1, 200, 340, 6);
  else p.arc(mx, my + r * 0.04, r * 0.2, r * 0.16, 20, 160, 6);
  g.restore();
};
const paw = (p: Pen, x: number, y: number, r: number, pad = false) => { p.ell(x, y, r, r * 0.85, FUR_D, 10); if (pad) p.ell(x, y + r * 0.1, r * 0.5, r * 0.4, PAD, 0); };
const arm = (p: Pen, pts: [number, number][], w: number, c = FUR_D) => p.line(pts, c, w);

export const drawBear = (o: BearOpts) => (p: Pen) => {
  const bob = o.bob ?? 0, cub = !!o.cub, hr = cub ? 128 : 104;
  const fur = mix(FUR, "#a89a8a", (o.grey ?? 0) * 0.35), belly = mix(FUR_L, "#c8bcae", (o.grey ?? 0) * 0.4);
  const pose = o.pose;
  if (pose === "sleep") {
    // curled up on its side, nose on its paws
    p.ell(330, 880, 220, 100, fur, 12); p.ell(360, 900, 140, 55, mix(fur, FUR_L, 0.3), 0);
    p.ell(500, 925, 60, 45, FUR_D, 10); p.ell(190, 935, 70, 32, FUR_D, 10);
    head(p, { ...o, face: "sleep", look: -1 }, 150, 870, 82);
    return;
  }
  const sitting = pose === "sit" || pose === "sitBottle" || pose === "sitBack";
  const back = pose === "back" || pose === "sitBack" || pose === "backCarry";
  if (sitting) {
    const by = 760, hy = cub ? 560 : 520;
    p.ell(300, by + 20, 200, 190, fur, 12);
    if (!back) { p.ell(300, by + 50, 130, 140, belly, 0); for (const s of [-1, 1]) { p.ell(300 + s * 120, 940, 70, 42, FUR_D, 10); p.ell(300 + s * 120, 938, 36, 26, PAD, 0); } }
    else for (const s of [-1, 1]) p.ell(300 + s * 150, 945, 62, 34, FUR_D, 10);
    if (pose === "sitBottle") {
      // the head first, then the old vodka bottle tipped up to the mouth over it, held in both paws
      head(p, o, 290, hy, hr, false);
      arm(p, [[190, by - 90], [250, hy + 150], [392, hy + 34]], 54); arm(p, [[410, by - 90], [500, hy + 110], [478, hy + 2]], 54);
      const g = p.g; g.save(); g.translate(342, hy + 47); g.rotate(-1.9);
      p.poly([[-14, -52], [14, -52], [16, -10], [-16, -10]], "#cfe6ea", 7);
      p.poly([[-34, -12], [34, -12], [38, 190], [-38, 190]], "#cfe6ea", 9); p.poly([[-29, 80], [29, 80], [33, 185], [-33, 185]], "#fffaf0", 0);
      p.poly([[-30, 20], [30, 20], [31, 62], [-31, 62]], "#c8382c", 4); g.restore();
      paw(p, 392, hy + 34, 30); paw(p, 478, hy + 2, 30);
      return;
    } else if (!back) { arm(p, [[180, by - 100], [150, by + 10], [190, by + 90]], 64); arm(p, [[420, by - 100], [450, by + 10], [410, by + 90]], 64); paw(p, 196, by + 96, 36, true); paw(p, 404, by + 96, 36, true); }
    head(p, o, 300, hy, hr, back);
    return;
  }
  // standing upright
  const ty = 690 + bob, hy = 360 + bob;
  for (const s of [-1, 1]) { p.ell(300 + s * 85, 905, 66, 85, FUR_D, 11); p.ell(300 + s * 85, 962, 62, 22, back ? FUR_D : PAD, back ? 0 : 0); }
  p.ell(300, ty, 180, 245, fur, 12);
  if (!back) p.ell(300, ty + 40, 115, 165, belly, 0);
  if (back) {
    arm(p, [[150, 560 + bob], [130, 680 + bob], [150, 780 + bob]], 70); if (pose !== "backCarry") arm(p, [[450, 560 + bob], [470, 680 + bob], [450, 780 + bob]], 70);
    if (pose === "backCarry") { crate(p, 380, 330 + bob, 280, 150); head(p, o, 292, hy, hr, true); arm(p, [[440, 560 + bob], [500, 520 + bob], [520, 440 + bob]], 62); p.ell(520, 440 + bob, 36, 32, FUR_D, 10); p.ell(300, ty + 150, 40, 30, FUR_D, 9); return; }
    p.ell(300, ty + 150, 40, 30, FUR_D, 9); // tail
    head(p, o, 300, hy, hr, true);
    return;
  }
  head(p, o, 300, hy, hr);
  if (pose === "carry") {
    crate(p, 150, 540 + bob, 300, 150);
    paw(p, 152, 600 + bob, 38); paw(p, 448, 600 + bob, 38);
  } else if (pose === "shell") {
    shellDraw(p, 300, 470 + bob, 300, 86, 0.12);
    arm(p, [[150, 560 + bob], [180, 660 + bob], [262, 640 + bob]], 64); arm(p, [[450, 560 + bob], [420, 700 + bob], [338, 700 + bob]], 64);
    paw(p, 268, 640 + bob, 34); paw(p, 332, 700 + bob, 34);
  } else if (pose === "wave") {
    const w = o.wave ?? 1;
    arm(p, [[150, 560 + bob], [130, 680 + bob], [160, 790 + bob]], 66); paw(p, 160, 795 + bob, 36);
    arm(p, [[450, 560 + bob], [505, 470 + bob - 30 * w], [490 + 18 * Math.sin(w * 6), 340 + bob - 40 * w]], 62); paw(p, 490 + 18 * Math.sin(w * 6), 330 + bob - 40 * w, 38, true);
  } else if (pose === "reach") {
    arm(p, [[160, 560 + bob], [130, 430 + bob], [170, 290 + bob]], 62); arm(p, [[440, 560 + bob], [470, 430 + bob], [430, 290 + bob]], 62);
    paw(p, 170, 284 + bob, 38, true); paw(p, 430, 284 + bob, 38, true);
  } else if (pose === "wrestle") {
    arm(p, [[150, 560 + bob], [70, 560 + bob], [40, 460 + bob]], 66); arm(p, [[450, 560 + bob], [530, 560 + bob], [560, 470 + bob]], 66);
    paw(p, 40, 452 + bob, 38, true); paw(p, 560, 462 + bob, 38, true);
  } else {
    arm(p, [[150, 560 + bob], [125, 680 + bob], [150, 790 + bob]], 68); arm(p, [[450, 560 + bob], [475, 680 + bob], [450, 790 + bob]], 68);
    paw(p, 152, 796 + bob, 38); paw(p, 448, 796 + bob, 38);
  }
};

/** the 22nd Company's badge: a bear walking upright with a shell on his shoulder, on a pale disc; k 0..1 painted so far */
export const badgeDraw = (k: number) => (p: Pen) => {
  const g = p.g; g.save(); g.beginPath(); g.rect(0, 0, 600 * Math.min(1, k * 1.08), 600); g.clip();
  p.ell(300, 300, 270, 270, "#efe6cc", 14);
  const B = "#5a3a22";
  // body leaning forward, walking right; legs; head; arm up to the shell on the shoulder
  p.ell(290, 330, 105, 140, B, 0);
  p.poly([[240, 420], [280, 430], [250, 540], [210, 535]], B, 0); p.poly([[310, 430], [350, 420], [380, 530], [340, 540]], B, 0);
  p.ell(355, 190, 72, 62, B, 0); p.ell(330, 135, 22, 22, B, 0); p.ell(420, 205, 42, 26, B, 0);
  p.ell(430, 196, 10, 8, "#1a1010", 0);
  p.stroke([[300, 270], [420, 330]], 46, B); // the far arm, then the shell in his arms, then the near arm round it
  shellDraw(p, 392, 180, 250, 78, 0.18);
  p.stroke([[262, 280], [300, 372], [410, 352]], 62, "#efe6cc"); p.stroke([[262, 280], [300, 372], [410, 352]], 46, B); p.ell(418, 350, 30, 27, B, 0);
  g.restore();
  if (k > 0 && k < 1) { const x = 600 * Math.min(1, k * 1.08); p.stroke([[x, 60], [x - 8, 540]], 10, "rgba(90,58,34,0.5)"); }
};

/** the pay book, open on the desk (900 x 600): entries appear one by one */
export const payBook = (n: number) => (p: Pen) => {
  p.poly([[10, 20], [450, 10], [452, 590], [12, 584]], "#f2ecd8", 8); p.poly([[450, 10], [890, 20], [888, 584], [452, 590]], "#f6f0de", 8);
  p.stroke([[451, 12], [451, 588]], 6, "#b8ac90");
  const t = (s: string, x: number, y: number, px: number, c = "#2a2420", f = "serif") => { const g = p.g; g.fillStyle = c; g.font = `bold ${px}px ${f}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, x, y); };
  t("SOLDIER'S", 230, 150, 50); t("PAY BOOK", 230, 230, 74);
  p.ell(230, 410, 90, 90, null, 7); t("22", 230, 410, 70, "#5a3a22");
  const hand = (s: string, x: number, y: number, i: number) => { const g = p.g; g.save(); g.beginPath(); g.rect(600, y - 60, 250 * Math.min(1, n - i), 110); g.clip(); t(s, x, y, 54, "#1e2a5a", "cursive"); g.restore(); };
  t("NAME", 560, 130, 30, "#6a6050", "sans-serif"); if (n > 0) hand("Wojtek", 720, 130, 0);
  p.stroke([[490, 160], [860, 160]], 3, "#b8ac90");
  t("RANK", 560, 260, 30, "#6a6050", "sans-serif"); if (n > 1) hand("Private", 720, 260, 1);
  p.stroke([[490, 290], [860, 290]], 3, "#b8ac90");
  t("No.", 540, 390, 30, "#6a6050", "sans-serif");
  if (n > 2) { const pts: [number, number][] = []; for (let i = 0; i < 24 * Math.min(1, n - 2); i++) pts.push([610 + i * 9, 392 - 16 * Math.sin(i * 1.1) - 6 * (i % 3)]); p.stroke(pts, 6, "#1e2a5a"); }
  p.stroke([[490, 420], [860, 420]], 3, "#b8ac90");
};
