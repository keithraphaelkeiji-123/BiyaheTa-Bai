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

// ---- stage 3 ----
const wood2 = (g, x, y, a, len = 56, r = 9) => {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.rect(-len / 2, -r, len, r * 2);
  const gr = g.createLinearGradient(0, -r, 0, r); gr.addColorStop(0, '#b07a48'); gr.addColorStop(1, '#5c3a1c'); g.fillStyle = gr; g.fill(); outline(g, 2.5);
  g.beginPath(); g.ellipse(len / 2, 0, r * 0.45, r, 0, 0, Math.PI * 2); g.fillStyle = '#e6c08a'; g.fill(); outline(g, 2);
  g.strokeStyle = 'rgba(120,70,30,0.8)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(len / 2, 0, r * 0.2, r * 0.5, 0, 0, Math.PI * 2); g.stroke();
  g.restore();
};
const stoneHead = (g, x, y, w, h, a) => {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.moveTo(-w / 2, -h / 3); g.lineTo(0, -h / 2); g.lineTo(w / 2, -h / 4); g.lineTo(w / 2, h / 3); g.lineTo(-w / 3, h / 2); g.closePath();
  g.fillStyle = shade(g, 0, 0, w, '#d0cac0', '#5e5850'); g.fill(); outline(g, 2.5); g.restore();
};
const fish = (g, cooked) => {
  g.beginPath(); g.moveTo(-30, 0); g.quadraticCurveTo(-4, -20, 22, -4); g.lineTo(34, -14); g.lineTo(32, 0); g.lineTo(34, 14); g.lineTo(22, 4); g.quadraticCurveTo(-4, 20, -30, 0);
  g.fillStyle = cooked ? shade(g, 0, 0, 34, '#e8a65a', '#8a4a1c') : shade(g, 0, 0, 34, '#bfe6f0', '#3a7a96'); g.fill(); outline(g, 2.5);
  g.fillStyle = '#111'; g.beginPath(); g.arc(-20, -3, 2.6, 0, Math.PI * 2); g.fill();
  if (cooked) { g.strokeStyle = 'rgba(60,25,8,0.8)'; g.lineWidth = 3; for (const x of [-8, 2, 12]) { g.beginPath(); g.moveTo(x, -8); g.lineTo(x + 5, 8); g.stroke(); } }
  else { g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-14, 6); g.quadraticCurveTo(2, 10, 16, 4); g.stroke(); }
};
const kit = (g, draw) => {
  g.fillStyle = 'rgba(120,80,40,0.9)'; g.beginPath(); g.roundRect(-34, -30, 68, 60, 10); g.fill(); outline(g, 2.5);
  g.strokeStyle = 'rgba(240,210,150,0.5)'; g.setLineDash([4, 4]); g.lineWidth = 2; g.beginPath(); g.roundRect(-29, -25, 58, 50, 7); g.stroke(); g.setLineDash([]);
  g.save(); g.scale(0.62, 0.62); draw(g); g.restore();
};
Object.assign(DRAW, {
  wood(g) { wood2(g, -4, 10, -0.15); wood2(g, 6, -6, -0.15, 50, 8); wood2(g, -2, -20, -0.15, 44, 7); },
  knife(g) {
    g.rotate(-0.7);
    g.beginPath(); g.rect(-34, -6, 26, 12); g.fillStyle = '#9da25a'; g.fill(); outline(g, 2.5);
    g.strokeStyle = 'rgba(70,60,20,0.8)'; g.lineWidth = 2; for (let x = -30; x < -8; x += 5) { g.beginPath(); g.moveTo(x, -6); g.lineTo(x + 3, 6); g.stroke(); }
    g.beginPath(); g.moveTo(-8, -8); g.lineTo(36, -2); g.lineTo(-8, 9); g.closePath(); g.fillStyle = shade(g, 10, 0, 40, '#e0dbd2', '#6a645c'); g.fill(); outline(g, 2.5);
  },
  axe(g) {
    g.rotate(-0.6);
    g.beginPath(); g.rect(-38, -4, 70, 8); const gr = g.createLinearGradient(0, -4, 0, 4); gr.addColorStop(0, '#a9784a'); gr.addColorStop(1, '#5a3a1e'); g.fillStyle = gr; g.fill(); outline(g, 2.5);
    stoneHead(g, 26, -8, 30, 34, 0.1);
    g.fillStyle = '#9da25a'; g.fillRect(18, -6, 10, 12); g.strokeStyle = 'rgba(20,12,4,0.85)'; g.lineWidth = 2; g.strokeRect(18, -6, 10, 12);
  },
  rod(g) {
    g.strokeStyle = '#6b4424'; g.lineWidth = 5; g.beginPath(); g.moveTo(-34, 34); g.quadraticCurveTo(0, -10, 30, -34); g.stroke();
    g.strokeStyle = 'rgba(230,230,200,0.9)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(30, -34); g.quadraticCurveTo(34, 0, 22, 20); g.stroke();
    g.fillStyle = '#ff3b2f'; g.beginPath(); g.arc(22, 22, 5, 0, Math.PI * 2); g.fill(); outline(g, 1.5);
  },
  flask(g) {
    g.beginPath(); g.ellipse(0, 6, 26, 24, 0, 0, Math.PI * 2); g.fillStyle = shade(g, 0, 6, 28, '#a5743f', '#4d3018'); g.fill(); outline(g);
    g.fillStyle = '#7a5530'; g.fillRect(-7, -26, 14, 10); g.strokeStyle = 'rgba(20,12,4,0.85)'; g.lineWidth = 2.5; g.strokeRect(-7, -26, 14, 10);
    g.strokeStyle = '#9da25a'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, -10, 16, 5, 0, 0, Math.PI * 2); g.stroke();
  },
  waterflask(g) {
    DRAW.flask(g);
    g.beginPath(); g.moveTo(10, 4); g.bezierCurveTo(4, 14, 4, 22, 12, 24); g.bezierCurveTo(20, 22, 20, 14, 14, 4); g.closePath();
    g.fillStyle = '#5ec8ff'; g.fill(); outline(g, 2);
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(10, 16, 2, 0, Math.PI * 2); g.fill();
  },
  rawfish(g) { fish(g, false); },
  cookedfish(g) { fish(g, true); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; for (const x of [-8, 6]) { g.beginPath(); g.moveTo(x, -22); g.quadraticCurveTo(x + 6, -30, x, -38); g.stroke(); } },
  campfireKit(g) { kit(g, k => { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.beginPath(); k.arc(Math.cos(a) * 26, Math.sin(a) * 14 + 10, 9, 0, Math.PI * 2); k.fillStyle = '#8f8a84'; k.fill(); outline(k, 2); } k.beginPath(); k.moveTo(-14, 10); k.quadraticCurveTo(0, -40, 14, 10); k.fillStyle = '#ff9a3c'; k.fill(); k.beginPath(); k.moveTo(-6, 10); k.quadraticCurveTo(0, -16, 6, 10); k.fillStyle = '#ffe9a0'; k.fill(); }); },
  shelterKit(g) { kit(g, k => { k.beginPath(); k.moveTo(-40, 30); k.lineTo(30, -30); k.lineTo(44, -30); k.lineTo(44, 30); k.closePath(); k.fillStyle = '#5c9a32'; k.fill(); outline(k, 3); k.fillStyle = '#6b4424'; k.fillRect(38, -32, 7, 62); }); },
  chestKit(g) { kit(g, k => { k.beginPath(); k.rect(-36, -10, 72, 40); k.fillStyle = '#8a6440'; k.fill(); outline(k, 3); k.beginPath(); k.moveTo(-36, -10); k.quadraticCurveTo(0, -42, 36, -10); k.closePath(); k.fillStyle = '#a07650'; k.fill(); outline(k, 3); k.fillStyle = '#9da25a'; k.fillRect(-24, -26, 8, 56); k.fillRect(16, -26, 8, 56); }); },
  rawmeat(g) { meat(g, '#c44a4a', '#6e1c1c', false); },
  cookedmeat(g) { meat(g, '#a8642e', '#4e2a10', true); },
  hide(g) {
    g.beginPath(); g.moveTo(-30, -22); g.quadraticCurveTo(-8, -32, 0, -24); g.quadraticCurveTo(10, -32, 30, -22); g.quadraticCurveTo(38, 0, 28, 24); g.quadraticCurveTo(0, 32, -28, 24); g.quadraticCurveTo(-38, 0, -30, -22); g.closePath();
    g.fillStyle = shade(g, 0, 0, 40, '#7a5a40', '#3a2818'); g.fill(); outline(g);
    g.strokeStyle = 'rgba(25,15,8,0.6)'; g.lineWidth = 1.5; for (let i = -20; i <= 20; i += 6) { g.beginPath(); g.moveTo(i, -16); g.lineTo(i + 3, -8); g.stroke(); g.beginPath(); g.moveTo(i - 2, 6); g.lineTo(i + 1, 14); g.stroke(); }
  },
  vest(g) {
    g.beginPath(); g.moveTo(-26, -30); g.lineTo(-10, -30); g.lineTo(-4, -10); g.lineTo(4, -10); g.lineTo(10, -30); g.lineTo(26, -30); g.lineTo(32, -12); g.lineTo(26, 30); g.lineTo(-26, 30); g.lineTo(-32, -12); g.closePath();
    g.fillStyle = shade(g, 0, 0, 40, '#8a6646', '#3e2a18'); g.fill(); outline(g);
    g.strokeStyle = '#d8c79a'; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 28); g.stroke(); g.setLineDash([]);
  },
  gardenKit(g) { kit(g, k => { k.beginPath(); k.rect(-40, 4, 80, 26); k.fillStyle = '#4a3220'; k.fill(); outline(k, 3); k.fillStyle = '#8a6440'; k.fillRect(-44, 0, 88, 8); for (const x of [-22, 0, 22]) { k.beginPath(); k.ellipse(x - 5, -6, 8, 4, -0.6, 0, Math.PI * 2); k.ellipse(x + 5, -8, 8, 4, 0.6, 0, Math.PI * 2); k.fillStyle = '#5fae35'; k.fill(); } }); },
  potKit(g) { kit(g, k => { k.strokeStyle = '#6b4424'; k.lineWidth = 5; for (const x of [-30, 30]) { k.beginPath(); k.moveTo(x, 34); k.lineTo(0, -34); k.stroke(); } k.beginPath(); k.ellipse(0, 8, 26, 22, 0, 0, Math.PI * 2); k.fillStyle = shade(k, 0, 8, 28, '#c07a4e', '#6e3a20'); k.fill(); outline(k, 3); k.beginPath(); k.moveTo(-10, 34); k.quadraticCurveTo(0, 16, 10, 34); k.fillStyle = '#ff9a3c'; k.fill(); }); },
  boarstew(g) { bowl(g, '#8a3a24', '#c8142a'); },
  fishstew(g) { bowl(g, '#e8d2a0', '#9fb8c0'); },
  crabcurry(g) { bowl(g, '#e0a040', '#ff7a3a'); },
  fruitbowl(g) { bowl(g, '#f5f0e0', '#c8142a', true); },
  crab(g) { crabIcon(g, '#d9542c', '#7a1d0c'); },
  cookedcrab(g) { crabIcon(g, '#ff8a4a', '#a8401a'); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; for (const x of [-8, 6]) { g.beginPath(); g.moveTo(x, -18); g.quadraticCurveTo(x + 6, -26, x, -34); g.stroke(); } },
  coins(g) {
    for (const [x, y] of [[-14, 14], [10, 16], [-2, 2], [14, -4], [-16, -6], [2, -16]]) {
      g.beginPath(); g.ellipse(x, y, 15, 12, 0, 0, Math.PI * 2); g.fillStyle = shade(g, x, y, 16, '#ffe58a', '#a8740e'); g.fill(); outline(g, 2);
      g.strokeStyle = 'rgba(120,80,10,0.7)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, 9, 7, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.moveTo(x, y - 4); g.lineTo(x, y + 4); g.stroke();
    }
  },
  idol(g) {
    g.beginPath(); g.moveTo(-14, 30); g.lineTo(-16, 4); g.quadraticCurveTo(-20, -30, 0, -34); g.quadraticCurveTo(20, -30, 16, 4); g.lineTo(14, 30); g.closePath();
    g.fillStyle = shade(g, 0, -4, 36, '#5a6470', '#1c2128'); g.fill(); outline(g);
    g.fillStyle = '#6fe0ff'; g.shadowColor = '#2fc8ff'; g.shadowBlur = 12;
    for (const [x, y] of [[-6, -14], [6, -14]]) { g.beginPath(); g.ellipse(x, y, 4, 2.5, 0, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.arc(0, 8, 7, 0, Math.PI * 2); g.lineWidth = 2.5; g.strokeStyle = '#6fe0ff'; g.stroke(); g.shadowBlur = 0;
  },
  bedKit(g) { kit(g, k => { k.beginPath(); k.rect(-42, -6, 84, 22); k.fillStyle = '#9bb85a'; k.fill(); outline(k, 3); k.fillStyle = '#6b4424'; k.fillRect(-46, 14, 92, 8); k.beginPath(); k.ellipse(-26, -10, 14, 7, 0, 0, Math.PI * 2); k.fillStyle = '#c7d08a'; k.fill(); outline(k, 2); }); }
});

function meat(g, c1, c2, cooked) {
  g.beginPath(); g.ellipse(-4, 4, 26, 20, -0.4, 0, Math.PI * 2); g.fillStyle = shade(g, -4, 4, 28, c1, c2); g.fill(); outline(g);
  g.beginPath(); g.ellipse(-8, 0, 10, 7, -0.4, 0, Math.PI * 2); g.fillStyle = cooked ? '#d9a066' : '#f2b8b0'; g.fill();
  g.beginPath(); g.moveTo(18, -8); g.lineTo(34, -22); g.lineWidth = 7; g.strokeStyle = '#efe6cf'; g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(20,12,4,0.85)'; g.stroke();
  g.beginPath(); g.arc(35, -23, 5, 0, Math.PI * 2); g.fillStyle = '#efe6cf'; g.fill(); outline(g, 2);
  if (cooked) { g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; for (const x of [-12, 2]) { g.beginPath(); g.moveTo(x, -20); g.quadraticCurveTo(x + 6, -28, x, -36); g.stroke(); } }
}
function bowl(g, soup, bits, fruit) {
  g.beginPath(); g.ellipse(0, 0, 34, 11, 0, 0, Math.PI * 2); g.fillStyle = soup; g.fill();
  for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(-20 + i * 8, -2 + (i % 2) * 4, fruit ? 6 : 4, 0, Math.PI * 2); g.fillStyle = fruit && i % 2 ? '#8a5a30' : bits; g.fill(); }
  g.beginPath(); g.moveTo(-36, 0); g.quadraticCurveTo(-34, 30, 0, 32); g.quadraticCurveTo(34, 30, 36, 0); g.closePath();
  g.fillStyle = shade(g, 0, 14, 36, '#a87a50', '#5a3a20'); g.fill(); outline(g);
  if (!fruit) { g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; for (const x of [-10, 8]) { g.beginPath(); g.moveTo(x, -12); g.quadraticCurveTo(x + 6, -22, x, -32); g.stroke(); } }
}
function crabIcon(g, c1, c2) {
  g.strokeStyle = c2; g.lineWidth = 3.5;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(s * 14, 4 + i * 6); g.lineTo(s * 30, 10 + i * 8); g.lineTo(s * 34, 22 + i * 4); g.stroke(); }
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 14, -4); g.quadraticCurveTo(s * 28, -10, s * 26, -24); g.stroke(); g.beginPath(); g.ellipse(s * 25, -28, 9, 7, s * 0.5, 0, Math.PI * 2); g.fillStyle = shade(g, s * 25, -28, 10, c1, c2); g.fill(); outline(g, 2); }
  g.beginPath(); g.ellipse(0, 4, 22, 15, 0, 0, Math.PI * 2); g.fillStyle = shade(g, 0, 4, 24, c1, c2); g.fill(); outline(g);
  g.fillStyle = '#1a0a04'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 6, -10, 3, 0, Math.PI * 2); g.fill(); }
}

export function makeIcons() {
  const out = {};
  for (const id of Object.keys(DRAW)) out[id] = make(DRAW[id]);
  return out;
}
