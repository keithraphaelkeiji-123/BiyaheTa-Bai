// DRIFT CITY: fireworks for the congratulations screen, drawn on a flat canvas over the street.
// Returns a function that stops them. bang() is called when one bursts.
export function fireworks(canvas, bang = () => {}) {
  const g = canvas.getContext('2d'), COL = ['#ff3fa4', '#ffcf3a', '#20d8ff', '#a64dff', '#ff7a3a'], sparks = [];
  let on = true, next = 0, last = performance.now();
  function burst(w, h) {
    const x = w * (Math.random() < 0.5 ? 0.06 + Math.random() * 0.24 : 0.7 + Math.random() * 0.24), y = h * (0.12 + Math.random() * 0.35), c = COL[Math.floor(Math.random() * COL.length)];
    for (let k = 0; k < 70; k++) { const a = Math.random() * 7, v = (0.55 + Math.random() * 0.45) * h * 0.38; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, max: 1 + Math.random() * 0.7, c }); }
    bang();
  }
  function frame(now) {
    if (!on) return; requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000), w = canvas.clientWidth, h = canvas.clientHeight; last = now;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    next -= dt; if (next <= 0 && sparks.length < 600) { burst(w, h); next = 0.35 + Math.random() * 0.6; }
    g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.lineWidth = 2;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.t += dt; if (s.t > s.max) { sparks.splice(i, 1); continue; }
      s.vx *= 1 - 1.6 * dt; s.vy = s.vy * (1 - 1.6 * dt) + h * 0.12 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      g.globalAlpha = 1 - s.t / s.max; g.strokeStyle = s.c; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * 0.06, s.y - s.vy * 0.06); g.stroke();
    }
    g.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
  return () => { on = false; g.clearRect(0, 0, canvas.width, canvas.height); };
}
