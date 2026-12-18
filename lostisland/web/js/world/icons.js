// LOST ISLAND: inventory icons, drawn with code on small canvases in one consistent style
// (soft shadow, outline, light from the top left). Returns image addresses (data: URLs) per item id.

function make(draw) {
  const S = 96, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  g.lineJoin = g.lineCap = 'round';
  // soft ground shadow
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(0, 30, 28, 7, 0, 0, Math.PI * 2); g.fill();
  draw(g);
  return c.toDataURL('image/png');
}
const shade = (g, x0, y0, r, c1, c2) => { const gr = g.createRadialGradient(x0 - r * 0.35, y0 - r * 0.4, r * 0.1, x0, y0, r); gr.addColorStop(0, c1); gr.addColorStop(1, c2); return gr; };
const outline = (g, w = 3) => { g.lineWidth = w; g.strokeStyle = 'rgba(20,12,4,0.85)'; g.stroke(); };

const DRAW = {
  coconut(g) {
    g.beginPath(); g.ellipse(0, 2, 26, 24, -0.3, 0, Math.PI * 2);
    g.fillStyle = shade(g, 0, 2, 30, '#a5743f', '#4d3018'); g.fill(); outline(g);
    g.strokeStyle = 'rgba(40,24,10,0.5)'; g.lineWidth = 2;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-18 + i * 4, -14 + i * 6); g.quadraticCurveTo(i * 5, 2, 16 + i * 3, 16 - i * 2); g.stroke(); }
    g.fillStyle = '#2a170a'; for (const [x, y] of [[-6, -8], [3, -11], [-1, -1]]) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); }
  },
  berries(g) {
    g.fillStyle = '#3f7a26'; g.beginPath(); g.ellipse(-4, -22, 14, 6, -0.5, 0, Math.PI * 2); g.fill(); outline(g, 2);
    for (const [x, y, r] of [[-12, 6, 11], [8, 8, 12], [-2, -8, 11], [14, -6, 9], [-16, -8, 8], [0, 20, 9]]) {
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = shade(g, x, y, r, '#ff6b7a', '#8c0f1f'); g.fill(); outline(g, 2);
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, Math.PI * 2); g.fill();
    }
  },
  stone(g) {
    g.beginPath(); g.moveTo(-26, 14); g.lineTo(-22, -10); g.lineTo(-6, -22); g.lineTo(16, -18); g.lineTo(28, 0); g.lineTo(20, 20); g.lineTo(-10, 24); g.closePath();
    g.fillStyle = shade(g, 0, 0, 32, '#c4bdb2', '#5e5850'); g.fill(); outline(g);
    g.strokeStyle = 'rgba(40,36,30,0.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-8, -4); g.lineTo(6, 2); g.lineTo(10, 12); g.stroke();
  },
  driftwood(g) {
    g.rotate(-0.45);
    g.beginPath(); g.moveTo(-34, -6); g.quadraticCurveTo(0, -12, 34, -5); g.lineTo(36, 6); g.quadraticCurveTo(0, 10, -34, 7); g.closePath();
    const gr = g.createLinearGradient(0, -12, 0, 10); gr.addColorStop(0, '#e2d6bd'); gr.addColorStop(1, '#8f826c'); g.fillStyle = gr; g.fill(); outline(g);
    g.strokeStyle = 'rgba(90,80,64,0.6)'; g.lineWidth = 1.5; for (const y of [-3, 1, 4]) { g.beginPath(); g.moveTo(-28, y); g.quadraticCurveTo(0, y - 3, 28, y); g.stroke(); }
    g.beginPath(); g.ellipse(-34, 0, 3, 6.5, 0, 0, Math.PI * 2); g.fillStyle = '#b9a88a'; g.fill(); outline(g, 2);
  },
  stick(g) {
    g.rotate(-0.8);
    g.beginPath(); g.moveTo(-38, -3); g.lineTo(38, -2); g.lineTo(38, 3); g.lineTo(-38, 4); g.closePath();
    const gr = g.createLinearGradient(0, -4, 0, 4); gr.addColorStop(0, '#a9784a'); gr.addColorStop(1, '#5a3a1e'); g.fillStyle = gr; g.fill(); outline(g, 2.5);
    g.beginPath(); g.moveTo(8, -2); g.lineTo(18, -13); g.lineTo(20, -11); g.lineTo(12, 0); g.closePath(); g.fill(); outline(g, 2);
    g.fillStyle = '#5c9a32'; g.beginPath(); g.ellipse(21, -16, 6, 3, -0.7, 0, Math.PI * 2); g.fill(); outline(g, 1.5);
  },
  leaves(g) {
    for (const [a, x, y, c] of [[-0.6, -10, 4, '#3e7a24'], [0.5, 10, 2, '#4f8f2e'], [0, 0, -4, '#64a83a']]) {
      g.save(); g.translate(x, y); g.rotate(a);
      g.beginPath(); g.moveTo(0, 30); g.quadraticCurveTo(-20, 0, 0, -30); g.quadraticCurveTo(20, 0, 0, 30);
      g.fillStyle = shade(g, 0, 0, 30, '#9fd36a', c); g.fill(); outline(g, 2.5);
      g.strokeStyle = 'rgba(230,255,200,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 28); g.lineTo(0, -26); g.stroke();
      g.restore();
    }
  },
  fiber(g) {
    g.strokeStyle = '#a7b45a'; g.lineWidth = 3;
    for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(i * 2.2, 28); g.bezierCurveTo(i * 5, 8, -i * 3, -8, i * 3.5, -30); g.stroke(); }
    g.strokeStyle = '#6f7a2c'; g.lineWidth = 1.5;
    for (let i = -4; i <= 4; i += 2) { g.beginPath(); g.moveTo(i * 2.2 + 1, 26); g.bezierCurveTo(i * 5, 8, -i * 3, -8, i * 3.5 + 1, -28); g.stroke(); }
    g.fillStyle = '#8a5a2b'; g.fillRect(-14, -3, 28, 7); g.strokeStyle = 'rgba(20,12,4,0.85)'; g.lineWidth = 2; g.strokeRect(-14, -3, 28, 7);
  }
};

export function makeIcons() {
  const out = {};
  for (const id of Object.keys(DRAW)) out[id] = make(DRAW[id]);
  return out;
}
