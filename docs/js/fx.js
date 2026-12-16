/* COLOR PANIC: visual effects on two canvases.
   #bg  = the WORLD background (Neon City, Galaxy, Lava, Ocean, Digital Dimension and the bonus worlds).
          It reacts to the game: more energy with a streak, a soft pulse on correct answers, a red tint in boss
          rounds and in the last 10 seconds of a rush, a short red flash on a mistake. Everything stays faint and
          behind the board, so it never hides or imitates a tile.
   #fx  = particle bursts on correct taps (the chosen effect) and late-game distraction flashes.
   Performance: the background is drawn at reduced resolution and at most ~30 fps; quality drops automatically when
   the phone struggles (or with "Battery saver graphics", or on low-end devices); reduced motion draws it once, still. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  // world colours: [ground, blob colours...]
  const WORLD = {
    midnight: { kind: 'city', colors: ['#3d7bff', '#a45cff', '#ff3b5c'] },
    galaxy: { kind: 'galaxy', colors: ['#6a4cff', '#3d7bff', '#ff4fd1'] },
    lava: { kind: 'lava', colors: ['#ff5a1f', '#ff3b5c', '#ffb02b'] },
    ocean: { kind: 'ocean', colors: ['#22e3f2', '#3d7bff', '#2fe08a'] },
    digital: { kind: 'digital', colors: ['#2fe08a', '#22e3f2', '#3d7bff'] },
    synthwave: { kind: 'grid', colors: ['#ff4fd1', '#22e3f2', '#ffd93b'], line: '#ff4fd1' },
    retro: { kind: 'grid', colors: ['#22e3f2', '#ff4fd1', '#ffd93b'], line: '#22e3f2' },
    sunset: { kind: 'blobs', colors: ['#ff8a2b', '#ff3b5c', '#ffd93b'] },
    aurora: { kind: 'blobs', colors: ['#2fe08a', '#a45cff', '#22e3f2'] },
    void: { kind: 'blobs', colors: ['#ffffff', '#666666', '#ff3b5c'] },
    minimal: { kind: 'minimal', colors: ['#9aa0b4', '#c9ccd8', '#b8bccb'] }
  };

  const FX = {
    bg: null, bctx: null, fx: null, fctx: null, w: 0, h: 0, bw: 0, bh: 0, dpr: 1, scale: 0.5,
    theme: 'midnight', style: 'sparks', calm: false, lowGfx: false, quality: 2,
    blobs: [], sprites: {}, stars: [], embers: [], bubbles: [], glyphs: [], buildings: [],
    parts: [], flashes: [], rings: [],
    mood: { energy: 0, boss: false, danger: false }, alarmT: 0, bossT: 0,
    distract: false, distractClock: 0, last: 0, frameN: 0, hidden: false, dirty: false, staticDrawn: false,
    perf: { sum: 0, n: 0, lastDrop: 0 },

    init() {
      this.bg = document.getElementById('bg'); this.bctx = this.bg.getContext('2d');
      this.fx = document.getElementById('fx'); this.fctx = this.fx.getContext('2d');
      // weaker phones start at medium quality
      const cores = root.navigator && navigator.hardwareConcurrency, mem = root.navigator && navigator.deviceMemory;
      if ((cores && cores <= 4) || (mem && mem <= 2)) this.quality = 1;
      this.resize();
      root.addEventListener('resize', () => this.resize());
      this.last = performance.now();
      requestAnimationFrame(t => this.frame(t));
    },
    resize() {
      this.dpr = Math.min(2, root.devicePixelRatio || 1);
      this.w = root.innerWidth; this.h = root.innerHeight;
      // the background is soft, so it is rendered at a fraction of the screen resolution
      this.scale = this.quality >= 2 ? 0.5 : 0.35;
      this.bw = Math.max(1, Math.round(this.w * this.scale)); this.bh = Math.max(1, Math.round(this.h * this.scale));
      this.bg.width = this.bw; this.bg.height = this.bh;
      this.fx.width = Math.round(this.w * this.dpr); this.fx.height = Math.round(this.h * this.dpr);
      this.fctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.build();
    },
    setTheme(theme) { this.theme = WORLD[theme] ? theme : 'midnight'; this.build(); },
    setStyle(style) { this.style = style; },
    setCalm(on) { this.calm = !!on; this.staticDrawn = false; this.drawBg(0, 0); },
    setLowGfx(on) { this.lowGfx = !!on; this.staticDrawn = false; this.build(); },
    setDistract(on) { this.distract = !!on; if (!on) this.flashes.length = 0; },
    setHidden(on) { this.hidden = !!on; },
    setMood(m) {
      const before = JSON.stringify(this.mood);
      Object.assign(this.mood, m);
      if (this.isStatic() && JSON.stringify(this.mood) !== before) this.staticDrawn = false;   // redraw the still picture once
    },
    // soft ring from the centre on a correct answer
    pulse(hex) { if (!this.isStatic()) this.rings.push({ c: hex, t: 0 }); },
    // short red flash on a mistake (skipped for the still background, which could not fade it out)
    alarm() { if (!this.isStatic()) this.alarmT = 0.45; },
    isStatic() { return this.calm || this.lowGfx || this.quality === 0; },

    // ---------- build the world's pieces (once per world / size change) ----------
    build() {
      const W = WORLD[this.theme], bw = this.bw, bh = this.bh, few = this.quality < 2 || this.lowGfx;
      // pre-rendered blob sprites: drawing an image is much cheaper than a new gradient every frame
      this.sprites = {};
      W.colors.forEach(col => {
        const s = document.createElement('canvas'), R = 128; s.width = s.height = R * 2;
        const g = s.getContext('2d'), grd = g.createRadialGradient(R, R, 0, R, R, R);
        grd.addColorStop(0, col + (this.theme === 'minimal' ? '22' : '40')); grd.addColorStop(1, col + '00');
        g.fillStyle = grd; g.fillRect(0, 0, R * 2, R * 2);
        this.sprites[col] = s;
      });
      const rnd = Math.random;
      this.blobs = Array.from({ length: few ? 4 : 6 }, (_, i) => ({ c: W.colors[i % W.colors.length], x: rnd(), y: rnd(), r: 0.28 + rnd() * 0.25,
        sx: (rnd() - 0.5) * 0.02, sy: (rnd() - 0.5) * 0.02, ph: rnd() * 6.28 }));
      this.stars = W.kind === 'galaxy' ? Array.from({ length: few ? 70 : 160 }, () => ({ x: rnd() * bw, y: rnd() * bh, r: rnd() < 0.1 ? 1.4 : 0.7, tw: rnd() * 6.28, sp: 0.5 + rnd() * 2 })) : [];
      this.embers = W.kind === 'lava' ? Array.from({ length: few ? 18 : 40 }, () => ({ x: rnd() * bw, y: rnd() * bh, v: 6 + rnd() * 18, r: 0.6 + rnd() * 1.4 })) : [];
      this.bubbles = W.kind === 'ocean' ? Array.from({ length: few ? 14 : 30 }, () => ({ x: rnd() * bw, y: rnd() * bh, v: 5 + rnd() * 12, r: 1 + rnd() * 3, ph: rnd() * 6.28 })) : [];
      this.glyphs = W.kind === 'digital' ? Array.from({ length: few ? 10 : 22 }, () => ({ x: Math.floor(rnd() * 24) / 24 * bw, y: rnd() * bh, v: 10 + rnd() * 30, len: 4 + Math.floor(rnd() * 8) })) : [];
      this.buildings = [];
      if (W.kind === 'city') {
        let x = 0;
        while (x < bw) { const bwid = 8 + rnd() * 18, bhgt = bh * (0.08 + rnd() * 0.22); this.buildings.push({ x, w: bwid, h: bhgt, lit: Array.from({ length: 12 }, () => rnd() < 0.35) }); x += bwid + 1; }
      }
      this.staticDrawn = false;
      this.drawBg(0, 0);
    },

    // ---------- background ----------
    drawBg(dt, t) {
      if (!this.bctx) return;
      const g = this.bctx, w = this.bw, h = this.bh, W = WORLD[this.theme], m = this.mood;
      const speed = this.isStatic() ? 0 : 1 + m.energy * 1.6;
      g.clearRect(0, 0, w, h);
      // blobs (every world)
      g.globalCompositeOperation = this.theme === 'minimal' ? 'source-over' : 'lighter';
      for (const b of this.blobs) {
        b.x += b.sx * dt * speed; b.y += b.sy * dt * speed; b.ph += dt * 0.4 * speed;
        if (b.x < -0.1 || b.x > 1.1) b.sx *= -1;
        if (b.y < -0.1 || b.y > 1.1) b.sy *= -1;
        if (W.kind === 'lava') { b.y -= dt * 0.015 * speed; if (b.y < -0.2) b.y = 1.2; }
        const r = b.r * Math.max(w, h) * (1 + 0.08 * Math.sin(b.ph)) * (1 + m.energy * 0.25);
        g.drawImage(this.sprites[b.c], b.x * w - r, b.y * h - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = 'source-over';
      // world details
      if (W.kind === 'galaxy') {
        g.fillStyle = '#ffffff';
        for (const s of this.stars) {
          s.tw += dt * s.sp; s.x -= dt * 2 * speed; if (s.x < 0) s.x += w;
          g.globalAlpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(s.tw));
          g.fillRect(s.x, s.y, s.r, s.r);
        }
        g.globalAlpha = 1;
      } else if (W.kind === 'lava') {
        for (const e of this.embers) {
          e.y -= e.v * dt * speed; if (e.y < -4) { e.y = h + 4; e.x = Math.random() * w; }
          g.fillStyle = 'rgba(255,170,60,' + (0.35 + 0.3 * Math.sin(e.y * 0.05)) + ')';
          g.beginPath(); g.arc(e.x, e.y, e.r, 0, 6.283); g.fill();
        }
      } else if (W.kind === 'ocean') {
        // light rays from the surface
        const sway = Math.sin(t * 0.0003) * 0.15;
        g.fillStyle = 'rgba(180,240,255,0.05)';
        for (let i = 0; i < 3; i++) {
          const x0 = w * (0.2 + i * 0.3 + sway);
          g.beginPath(); g.moveTo(x0 - w * 0.04, 0); g.lineTo(x0 + w * 0.04, 0); g.lineTo(x0 + w * 0.22, h); g.lineTo(x0 - w * 0.02, h); g.closePath(); g.fill();
        }
        g.strokeStyle = 'rgba(200,245,255,0.35)'; g.lineWidth = 0.8;
        for (const b of this.bubbles) {
          b.y -= b.v * dt * speed; b.ph += dt * 2; if (b.y < -6) { b.y = h + 6; b.x = Math.random() * w; }
          g.beginPath(); g.arc(b.x + Math.sin(b.ph) * 2, b.y, b.r, 0, 6.283); g.stroke();
        }
      } else if (W.kind === 'digital' || W.kind === 'grid') {
        // perspective floor grid moving towards you
        const line = W.kind === 'digital' ? '#2fe08a' : W.line, horizon = h * 0.62;
        g.strokeStyle = line; g.globalAlpha = 0.16; g.lineWidth = 1;
        const off = ((t * 0.00025 * speed) % 1);
        for (let i = 0; i < 10; i++) { const k = (i + off) / 10, y = horizon + (h - horizon) * k * k; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(w / 2 + i * w * 0.03, horizon); g.lineTo(w / 2 + i * w * 0.2, h); g.stroke(); }
        g.globalAlpha = 1;
        if (W.kind === 'digital') {
          g.fillStyle = 'rgba(47,224,138,0.28)';
          for (const q of this.glyphs) {
            q.y += q.v * dt * speed; if (q.y - q.len * 4 > horizon) { q.y = -10; }
            for (let j = 0; j < q.len; j++) { g.globalAlpha = (1 - j / q.len) * 0.5; g.fillRect(q.x, q.y - j * 4, 2, 2.5); }
          }
          g.globalAlpha = 1;
        }
      } else if (W.kind === 'city') {
        // skyline with a few lit windows that slowly change
        for (const b of this.buildings) {
          g.fillStyle = 'rgba(8,6,20,0.85)'; g.fillRect(b.x, h - b.h, b.w, b.h);
          g.fillStyle = 'rgba(255,217,59,0.35)';
          for (let k = 0; k < b.lit.length; k++) {
            if (!b.lit[k]) continue;
            const wx = b.x + 2 + (k % 3) * (b.w / 3), wy = h - b.h + 3 + Math.floor(k / 3) * 5;
            if (wy < h - 2) g.fillRect(wx, wy, 1.4, 1.6);
          }
          if (!this.isStatic() && Math.random() < dt * 0.3) b.lit[(Math.random() * b.lit.length) | 0] ^= true;
        }
      }
      // faint grid lines give the arcade feel (not on the minimal world)
      if (this.theme !== 'minimal') {
        g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1;
        const step = 19, gOff = this.isStatic() ? 0 : (t / 120) % step;
        g.beginPath();
        for (let y = -step + gOff; y < h; y += step) { g.moveTo(0, y); g.lineTo(w, y); }
        for (let x = 0; x < w; x += step) { g.moveTo(x, 0); g.lineTo(x, h); }
        g.stroke();
      }
      // ---- reactions ----
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i]; r.t += dt;
        if (r.t > 0.6) { this.rings.splice(i, 1); continue; }
        g.strokeStyle = r.c; g.globalAlpha = 0.22 * (1 - r.t / 0.6); g.lineWidth = 3;
        g.beginPath(); g.arc(w / 2, h * 0.55, (0.1 + r.t) * Math.max(w, h) * 0.6, 0, 6.283); g.stroke();
      }
      g.globalAlpha = 1;
      if (m.boss || m.danger) {
        this.bossT += dt;
        const a = (m.boss ? 0.12 : 0.08) + 0.05 * Math.sin(this.bossT * (m.danger ? 7 : 3));
        const grd = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
        grd.addColorStop(0, 'rgba(255,40,70,0)'); grd.addColorStop(1, 'rgba(255,40,70,' + a.toFixed(3) + ')');
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
      }
      if (this.alarmT > 0) {
        this.alarmT -= dt || 0.05;
        g.fillStyle = 'rgba(255,40,70,' + Math.max(0, this.alarmT * 0.35).toFixed(3) + ')'; g.fillRect(0, 0, w, h);
      }
    },

    // particle burst at screen position x, y in colour hex
    burst(x, y, hex, big) {
      const cap = this.lowGfx ? 60 : this.quality >= 2 ? 240 : 120;
      if (this.parts.length > cap) return;
      const few = this.calm || this.lowGfx;
      const n = Math.round((few ? 8 : this.quality >= 2 ? 22 : 14) * (big ? 1.6 : 1));
      const st = this.style;
      if (st === 'rings') {
        for (let i = 0; i < (few ? 1 : 3); i++) this.parts.push({ kind: 'ring', x, y, r: 6 + i * 8, vr: 160 + i * 40, life: 0.55, max: 0.55, c: hex });
        return;
      }
      if (st === 'fireworks') {
        for (let k = 0; k < (few ? 1 : 3); k++) {
          const cx = x + (Math.random() - 0.5) * 120, cy = y - 40 - Math.random() * 90, col = CP.COLORS[(Math.random() * CP.COLORS.length) | 0].hex;
          for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; this.parts.push({ kind: 'sparks', x: cx, y: cy, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, life: 0.6 + k * 0.12, max: 0.9, c: col, s: 2.2, rot: 0, vrot: 0 }); }
        }
        return;
      }
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = (few ? 120 : 200) + Math.random() * 260;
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
        this.watchPerformance(dt, t);
        this.frameN++;
        if (this.isStatic()) {
          // still background: drawn once, again only when something changes
          if (!this.staticDrawn) { this.drawBg(0, 0); this.staticDrawn = true; }
        } else {
          // ~30 fps for the background on good phones, ~20 fps on weaker ones
          const every = this.quality >= 2 ? 2 : 3;
          if (this.frameN % every === 0) this.drawBg(dt * every, t);
        }
        this.stepDistract(dt);
        this.drawFx(dt);
      }
      requestAnimationFrame(tt => this.frame(tt));
    },
    // automatic quality: if frames are slow for a while, lower the quality (never below 0)
    watchPerformance(dt, t) {
      const p = this.perf;
      p.sum += dt; p.n++;
      if (p.n >= 90) {
        const avg = p.sum / p.n;
        if (avg > 0.026 && this.quality > 0 && t - p.lastDrop > 4000) { this.quality--; p.lastDrop = t; this.resize(); }
        p.sum = 0; p.n = 0;
      }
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
    clear() { this.parts.length = 0; this.flashes.length = 0; this.rings.length = 0; }
  };

  function star(g, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }

  CP.FX = FX;
  CP.WORLD_FX = WORLD;
})(typeof window !== 'undefined' ? window : globalThis);
