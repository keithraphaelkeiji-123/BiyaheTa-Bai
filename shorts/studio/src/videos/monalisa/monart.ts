// The Mona Lisa as a flat cartoon painting (our own simple drawing after Leonardo's public-domain portrait), shared by the
// wall texture, the carried card, the posters and the newspapers. Draws into (0,0)-(w,h).
export const drawMona = (g: CanvasRenderingContext2D, w: number, h: number, ink = true) => {
  const X = (v: number) => v * w, Y = (v: number) => v * h, lw = Math.max(2, w * 0.012);
  // the hazy landscape: sky, blue-green hills, a winding road and a little bridge
  const sky = g.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, "#9fb8a8"); sky.addColorStop(1, "#c8c49a");
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = "#7a9a8a"; g.beginPath(); g.moveTo(0, Y(0.36)); g.quadraticCurveTo(X(0.2), Y(0.24), X(0.38), Y(0.34)); g.lineTo(X(0.38), Y(0.6)); g.lineTo(0, Y(0.6)); g.fill();
  g.beginPath(); g.moveTo(w, Y(0.3)); g.quadraticCurveTo(X(0.82), Y(0.22), X(0.62), Y(0.36)); g.lineTo(X(0.62), Y(0.6)); g.lineTo(w, Y(0.6)); g.fill();
  g.fillStyle = "#8a8a5a"; g.fillRect(0, Y(0.46), w, Y(0.2));
  g.strokeStyle = "#c8a868"; g.lineWidth = lw * 1.4; g.beginPath(); g.moveTo(X(0.04), Y(0.56)); g.quadraticCurveTo(X(0.16), Y(0.46), X(0.08), Y(0.4)); g.stroke();
  g.strokeStyle = "#a88a58"; g.beginPath(); g.moveTo(X(0.82), Y(0.5)); g.lineTo(X(0.96), Y(0.47)); g.stroke();
  // the dark dress and shoulders
  g.fillStyle = "#3a2a1e"; g.beginPath(); g.moveTo(X(0.06), h); g.quadraticCurveTo(X(0.1), Y(0.55), X(0.36), Y(0.5)); g.lineTo(X(0.64), Y(0.5));
  g.quadraticCurveTo(X(0.9), Y(0.55), X(0.94), h); g.fill();
  g.fillStyle = "#5a4020"; g.beginPath(); g.ellipse(X(0.5), Y(0.56), X(0.15), Y(0.04), 0, 0, Math.PI); g.fill();
  g.fillStyle = "#d8b07a"; g.beginPath(); g.ellipse(X(0.5), Y(0.55), X(0.12), Y(0.045), 0, 0, Math.PI); g.fill();
  // the folded hands
  g.fillStyle = "#e0b888"; g.beginPath(); g.ellipse(X(0.42), Y(0.86), X(0.13), Y(0.045), -0.2, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(X(0.56), Y(0.88), X(0.13), Y(0.04), 0.15, 0, Math.PI * 2); g.fill();
  // hair falling to the shoulders, the dark veil
  g.fillStyle = "#2a1a12"; g.beginPath(); g.ellipse(X(0.5), Y(0.33), X(0.2), Y(0.22), 0, 0, Math.PI * 2); g.fill();
  g.fillRect(X(0.3), Y(0.33), X(0.08), Y(0.2)); g.fillRect(X(0.62), Y(0.33), X(0.08), Y(0.2));
  // the face, the soft smile
  g.fillStyle = "#e6be8e"; g.beginPath(); g.ellipse(X(0.5), Y(0.33), X(0.13), Y(0.15), 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e6be8e"; g.fillRect(X(0.45), Y(0.44), X(0.1), Y(0.07));
  g.fillStyle = "#2a1a12"; g.beginPath(); g.ellipse(X(0.5), Y(0.2), X(0.14), Y(0.05), 0, Math.PI, 0); g.fill();
  g.fillStyle = "#2a1a12"; g.beginPath(); g.ellipse(X(0.445), Y(0.31), X(0.018), Y(0.011), 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(X(0.555), Y(0.31), X(0.018), Y(0.011), 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#9a5a3a"; g.lineWidth = lw; g.lineCap = "round"; g.beginPath(); g.moveTo(X(0.46), Y(0.4)); g.quadraticCurveTo(X(0.5), Y(0.415), X(0.545), Y(0.395)); g.stroke();
  g.strokeStyle = "#c89a6a"; g.beginPath(); g.moveTo(X(0.5), Y(0.33)); g.lineTo(X(0.49), Y(0.365)); g.stroke();
  // a soft varnish glow and the outline
  const vg = g.createRadialGradient(X(0.5), Y(0.45), w * 0.2, X(0.5), Y(0.5), w * 0.8); vg.addColorStop(0, "rgba(255,220,150,0)"); vg.addColorStop(1, "rgba(60,40,10,0.35)");
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
  if (ink) { g.strokeStyle = "#1e1418"; g.lineWidth = lw * 1.6; g.strokeRect(lw, lw, w - 2 * lw, h - 2 * lw); }
};
/** the gilded frame around her (frame w x h, picture inset by m) */
export const drawFramed = (g: CanvasRenderingContext2D, w: number, h: number, inset = 0.16) => {
  const mx = w * inset, my = h * inset * (w / h) * 1.0;
  g.fillStyle = "#c89a38"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#e8c460"; g.fillRect(w * 0.03, h * 0.025, w * 0.94, h * 0.95);
  g.fillStyle = "#a87a28"; g.fillRect(mx * 0.7, my * 0.7, w - 1.4 * mx * 0.7, h - 1.4 * my * 0.7);
  g.save(); g.translate(mx, my); drawMona(g, w - 2 * mx, h - 2 * my); g.restore();
  g.strokeStyle = "#3a2410"; g.lineWidth = Math.max(3, w * 0.02); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
};
