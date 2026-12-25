// draws Max's sheets and his separate pieces in a plain page (run: node scripts/max_sheets.mjs)
import { Pen } from "./videos/crush/toon";
import { drawMaxFull, EXPRS, maxBody, maxBrows, maxEyes, maxFx, maxHead, maxMouth, maxSkull, MaxExpr, MaxView, MC } from "./max";
const BG: Record<MaxExpr, string> = { neutral: "#2f86ea", happy: "#ffc81a", angry: "#e0574a", scared: "#8b81a8", sad: "#2b3a78", suspicious: "#f08a30" };
const VIEWS: MaxView[] = ["front", "threeQuarter"], K = 2;
const page = (w: number, h: number, k = K) => { const c = document.createElement("canvas"); c.width = w * k; c.height = h * k; const g = c.getContext("2d")!; g.setTransform(k, 0, 0, k, 0, 0);
  const at = (x: number, y: number, s: number, fn: (p: Pen) => void) => { g.save(); g.translate(x, y); g.scale(s, s); fn(new Pen(g)); g.restore(); };
  const text = (t: string, x: number, y: number, px: number, col = MC.ink) => { g.fillStyle = col; g.font = `800 ${px}px Inter, 'DejaVu Sans', sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y); };
  const card = (x: number, y: number, cw: number, ch: number, col: string) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, cw, ch, 24); g.fill(); };
  return { c, g, at, text, card }; };
const W = window as unknown as Record<string, unknown>;
W.turn = () => { const { c, g, at, text } = page(1080, 1920); g.fillStyle = BG.neutral; g.fillRect(0, 0, 1080, 1920); g.fillStyle = "#7a7098"; g.fillRect(0, 1420, 1080, 500); text("MAX", 540, 150, 130, MC.cream);
  const s = 1.6; VIEWS.forEach((v, i) => { const cx = i ? 800 : 280, y0 = 1640 - 898 * s;
    g.fillStyle = "#4d4175"; g.beginPath(); g.moveTo(cx + 120, 1642); g.lineTo(cx - 110, 1642); g.lineTo(cx - 250, 1520); g.quadraticCurveTo(cx - 200, 1476, cx - 80, 1500); g.lineTo(cx + 100, 1580); g.fill();
    at(cx - 300 * s, y0, s, (p) => drawMaxFull(p, v, "neutral")); text(i ? "3/4 VIEW" : "FRONT", cx, 1770, 56, MC.cream); }); return c.toDataURL(); };
W.faces = () => { const { c, g, at, text, card } = page(1080, 1920), w = 344, h = 446; g.fillStyle = MC.cream; g.fillRect(0, 0, 1080, 1920);
  VIEWS.forEach((v, r) => EXPRS.forEach((e, i) => { const x = 12 + (i % 3) * (w + 12), y = 34 + (r * 2 + Math.floor(i / 3)) * (h + 12) + r * 24, s = 1.14; card(x, y, w, h, BG[e]);
    at(x + w / 2 - (r ? 312 : 300) * s, y + 212 - 284 * s, s, (p) => maxHead(p, v, e)); text(e.toUpperCase(), x + w / 2, y + h - 46, 38, e === "happy" || e === "suspicious" ? MC.ink : MC.cream); })); return c.toDataURL(); };
W.parts = () => { const { c, g, at, text, card } = page(1080, 1920); g.fillStyle = MC.cream; g.fillRect(0, 0, 1080, 1920);
  ["EYEBROWS", "EYES", "MOUTH", "TOGETHER"].forEach((t, i) => text(t, 142 + i * 265, 50, 32));
  EXPRS.forEach((e, r) => { const y = 92 + r * 304; [maxBrows, maxEyes, maxMouth, maxHead].forEach((fn, i) => { const x = 14 + i * 265; card(x, y, 257, 292, i < 3 ? "#ffffff" : BG[e]); const s = i < 3 ? 1.3 : 0.74, cy = [262, 314, 368, 292][i];
    at(x + 128 - 300 * s, y + (i < 3 ? 130 : 142) - cy * s, s, (p) => (fn as (p: Pen, v: MaxView, e: MaxExpr) => void)(p, "front", e)); text(e.toUpperCase(), x + 128, y + 264, 23, i < 3 || e === "happy" || e === "suspicious" ? MC.ink : MC.cream); }); }); return c.toDataURL(); };
/** every piece on its own see-through picture. All face pieces share one 960 x 960 frame, so they line up when stacked */
W.pieces = () => { const o: Record<string, string> = {}, face = (n: string, fn: (p: Pen) => void) => { const q = page(480, 480); q.at(-70, -50, 1, fn); o[n] = q.c.toDataURL(); };
  for (const v of VIEWS) { const d = v === "front" ? "front" : "three_quarter"; for (const [n, e] of [["head", "neutral"], ["head_hair_up", "scared"], ["head_hair_down", "sad"]] as [string, MaxExpr][]) face(`${d}/${n}`, (p) => maxSkull(p, v, e));
    for (const e of EXPRS) { face(`${d}/brows_${e}`, (p) => maxBrows(p, v, e)); face(`${d}/eyes_${e}`, (p) => maxEyes(p, v, e)); face(`${d}/mouth_${e}`, (p) => maxMouth(p, v, e)); if (["scared", "sad", "angry"].includes(e)) face(`${d}/extra_${e}`, (p) => maxFx(p, v, e)); face(`check/${d}_${e}`, (p) => maxHead(p, v, e)); }
    const b = page(480, 960); b.at(-70, -50, 1, (p) => maxBody(p, v)); o[`${d}/body`] = b.c.toDataURL(); } return o; };
