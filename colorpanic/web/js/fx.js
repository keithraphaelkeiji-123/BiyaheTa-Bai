/* COLOR PANIC: visual effects on two canvases.
   #bg  = slow animated background (depends on the chosen theme)
   #fx  = particle bursts on correct taps (depends on the chosen effect) and late-game distraction flashes.
   Reduced motion: the background is drawn still and particles are fewer and shorter. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  const THEME_COLORS = {
    midnight: ['#3d7bff', '#a45cff', '#ff3b5c'],
    synthwave: ['#ff4fd1', '#22e3f2', '#ffd93b'],
    ocean: ['#22e3f2', '#3d7bff', '#2fe08a'],
    aurora: ['#2fe08a', '#a45cff', '#22e3f2'],
    sunset: ['#ff8a2b', '#ff3b5c', '#ffd93b'],
    void: ['#ffffff', '#666666', '#ff3b5c']
  };

  const FX = {
    bg: null, bctx: null, fx: null, fctx: null, w: 0, h: 0, dpr: 1,
    blobs: [], parts: [], flashes: [], theme: 'midnight', style: 'sparks', calm: false,
    distract: false, distractClock: 0, last: 0, running: false, hidden: false,

    init() {
      this.bg = document.getElementById('bg'); this.bctx = this.bg.getContext('2d');
      this.fx = document.getElementById('fx'); this.fctx = this.fx.getContext('2d');
      this.resize();
      root.addEventListener('resize', () => this.resize());
      this.makeBlobs();
      this.running = true; this.last = performance.now();
      requestAnimationFrame(t => this.frame(t));
    },
    resize() {
      this.dpr = Math.min(2, root.devicePixelRatio || 1);
      this.w = root.innerWidth; this.h = root.innerHeight;
      for (const c of [this.bg, this.fx]) { c.width = Math.round(this.w * this.dpr); c.height = Math.round(this.h * this.dpr); }
      this.bctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.fctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.drawBg(0);
    },
    setTheme(theme) { this.theme = THEME_COLORS[theme] ? theme : 'midnight'; this.makeBlobs(); },
    setStyle(style) { this.style = style; },
    setCalm(on) { this.calm = !!on; this.drawBg(0); },
    setDistract(on) { this.distract = !!on; if (!on) this.flashes.length = 0; },
    setHidden(on) { this.hidden = !!on; },

    makeBlobs() {
      const cols = THEME_COLORS[this.theme];
      this.blobs = [];
      for (let i = 0; i < 6; i++) {
        this.blobs.push({ c: cols[i % cols.length], x: Math.random(), y: Math.random(), r: 0.25 + Math.random() * 0.25,
          sx: (Math.random() - 0.5) * 0.02, sy: (Math.random() - 0.5) * 0.02, ph: Math.random() * 6.28 });
      }
    },

    drawBg(dt) {
      if (!this.bctx) return;
      const g = this.bctx, w = this.w, h = this.h;
      g.clearRect(0, 0, w, h);
      g.globalCompositeOperation = 'lighter';
      for (const b of this.blobs) {
        if (!this.calm) {
          b.x += b.sx * dt; b.y += b.sy * dt; b.ph += dt * 0.4;
          if (b.x < -0.1 || b.x > 1.1) b.sx *= -1;
          if (b.y < -0.1 || b.y > 1.1) b.sy *= -1;
        }
        const r = b.r * Math.max(w, h) * (1 + 0.08 * Math.sin(b.ph));
        const grd = g.createRadialGradient(b.x * w, b.y * h, 0, b.x * w, b.y * h, r);
        grd.addColorStop(0, b.c + '2e'); grd.addColorStop(1, b.c + '00');
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
      }
      g.globalCompositeOperation = 'source-over';
      // faint grid lines give the arcade feel
      g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1;
      const step = 38, off = this.calm ? 0 : (performance.now() / 60) % step;
      g.beginPath();
      for (let y = -step + off; y < h; y += step) { g.moveTo(0, y); g.lineTo(w, y); }
      for (let x = 0; x < w; x += step) { g.moveTo(x, 0); g.lineTo(x, h); }
      g.stroke();
    },

    // particle burst at screen position x, y in colour hex
    burst(x, y, hex, big) {
      const n = (this.calm ? 8 : 22) * (big ? 1.6 : 1);
      const st = this.style;
      if (st === 'rings') {
        for (let i = 0; i < (this.calm ? 1 : 3); i++) this.parts.push({ kind: 'ring', x, y, r: 6 + i * 8, vr: 160 + i * 40, life: 0.55, max: 0.55, c: hex });
        return;
      }
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = (this.calm ? 120 : 200) + Math.random() * 260;
        this.parts.push({
          kind: st, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (st === 'confetti' ? 120 : 0),
          life: 0.5 + Math.random() * 0.4, max: 0.9, c: st === 'confetti' ? CP.COLORS[i % CP.COLORS.length].hex : hex,
          s: st === 'stars' ? 5 + Math.random() * 4 : 2 + Math.random() * 3, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 12
        });
      }
    },

    // late game: random coloured shapes flash behind the board to distract (never covers the tiles)
    stepDistract(dt) {
      if (!this.distract || this.calm) return;
      this.distractClock -= dt;
      if (this.distractClock <= 0) {
        this.distractClock = 0.35 + Math.random() * 0.5;
        const c = CP.COLORS[(Math.random() * CP.COLORS.length) | 0];
        this.flashes.push({ x: Math.random() * this.w, y: Math.random() * this.h, r: 30 + Math.random() * 70, c: c.hex, life: 0.6, max: 0.6 });
      }
    },

    frame(t) {
      const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
      if (!this.hidden) {
        if (!this.calm) this.drawBg(dt);
        this.stepDistract(dt);
        this.drawFx(dt);
      }
      requestAnimationFrame(tt => this.frame(tt));
    },

    drawFx(dt) {
      const g = this.fctx;
      if (!this.parts.length && !this.flashes.length) { if (this.dirty) { g.clearRect(0, 0, this.w, this.h); this.dirty = false; } return; }
      this.dirty = true;
      g.clearRect(0, 0, this.w, this.h);
      for (let i = this.flashes.length - 1; i >= 0; i--) {
        const f = this.flashes[i]; f.life -= dt;
        if (f.life <= 0) { this.flashes.splice(i, 1); continue; }
        g.globalAlpha = 0.12 * (f.life / f.max);
        g.fillStyle = f.c; g.beginPath(); g.arc(f.x, f.y, f.r, 0, 6.283); g.fill();
      }
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i]; p.life -= dt;
        if (p.life <= 0) { this.parts.splice(i, 1); continue; }
        const a = Math.max(0, p.life / p.max);
        g.globalAlpha = a;
        if (p.kind === 'ring') {
          p.r += p.vr * dt;
          g.strokeStyle = p.c; g.lineWidth = 4 * a; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.stroke();
          continue;
        }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy = p.vy * 0.92 + (p.kind === 'confetti' ? 500 : 140) * dt; p.rot += p.vrot * dt;
        g.fillStyle = p.c;
        if (p.kind === 'confetti') {
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-4, -2, 8, 4); g.restore();
        } else if (p.kind === 'stars') {
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot); star(g, p.s); g.restore();
        } else {
          g.beginPath(); g.arc(p.x, p.y, p.s, 0, 6.283); g.fill();
        }
      }
      g.globalAlpha = 1;
    },
    clear() { this.parts.length = 0; this.flashes.length = 0; }
  };

  function star(g, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }

  CP.FX = FX;
})(typeof window !== 'undefined' ? window : globalThis);
