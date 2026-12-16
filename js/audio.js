/* COLOR PANIC: sound effects and music, synthesized with the Web Audio API (no sound files, works offline).
   Three sound packs change the waveforms and pitches. Also vibration (Android WebView supports navigator.vibrate). */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  // Each pack: waveform for notes, base note frequency, how long notes ring.
  const PACKS = {
    arcade: { wave: 'square', base: 523.25, ring: 0.09, vol: 0.18, music: 'triangle' },
    chimes: { wave: 'sine', base: 659.25, ring: 0.35, vol: 0.32, music: 'sine' },
    retro: { wave: 'sawtooth', base: 440, ring: 0.07, vol: 0.12, music: 'square' }
  };
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // pentatonic steps for rising streak notes
  const semi = (f, n) => f * Math.pow(2, n / 12);

  const A = {
    ctx: null, master: null, sfxGain: null, musicGain: null,
    settings: { sfx: 0.8, music: true, musicVol: 0.5, vibrate: true },
    pack: PACKS.arcade, packId: 'arcade',
    musicTimer: null, musicStep: 0, musicOn: false, intense: 0,

    // Browsers only allow audio after a user gesture: called on the first tap.
    unlock() {
      if (!this.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        try {
          this.ctx = new AC();
          this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
          this.sfxGain = this.ctx.createGain(); this.sfxGain.connect(this.master);
          this.musicGain = this.ctx.createGain(); this.musicGain.connect(this.master);
          this.applyVolumes();
        } catch (e) { this.ctx = null; return; }
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },
    configure(settings, packId) {
      this.settings = settings;
      this.setPack(packId);
      this.applyVolumes();
    },
    setPack(id) { this.packId = PACKS[id] ? id : 'arcade'; this.pack = PACKS[this.packId]; },
    applyVolumes() {
      if (!this.ctx) return;
      this.sfxGain.gain.value = this.settings.sfx;
      this.musicGain.gain.value = this.settings.music ? this.settings.musicVol * 0.35 : 0;
    },

    // one synthesized note: frequency, start offset, duration, waveform, volume, optional pitch slide target
    tone(freq, at, dur, wave, vol, slideTo) {
      if (!this.ctx || this.settings.sfx <= 0) return;
      const t = this.ctx.currentTime + (at || 0);
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = wave || this.pack.wave;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || this.pack.vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.sfxGain);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise(at, dur, vol) {
      if (!this.ctx || this.settings.sfx <= 0) return;
      const t = this.ctx.currentTime + (at || 0), len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = buf; g.gain.value = vol || 0.2; s.connect(g); g.connect(this.sfxGain); s.start(t);
    },

    // ----- the game's sounds -----
    correct(streak) {
      const p = this.pack, step = SCALE[Math.min(SCALE.length - 1, Math.max(0, streak - 1) % SCALE.length)];
      const f = semi(p.base, step);
      this.tone(f, 0, p.ring + 0.05);
      this.tone(f * 2, 0.04, p.ring, null, p.vol * 0.5);
    },
    wrong() {
      this.tone(220, 0, 0.35, 'sawtooth', 0.22, 70);
      this.noise(0, 0.18, 0.15);
    },
    click() { this.tone(semi(this.pack.base, 7), 0, 0.05, this.pack.wave, this.pack.vol * 0.6); },
    tick(n) { this.tone(n > 0 ? 660 : 990, 0, n > 0 ? 0.12 : 0.3, 'square', 0.16); },
    gameOver() {
      const b = this.pack.base / 2;
      [0, -3, -7, -12].forEach((s, i) => this.tone(semi(b, s), i * 0.14, 0.24, this.pack.wave, this.pack.vol * 0.9));
    },
    alert() { this.tone(880, 0, 0.08, 'square', 0.15); this.tone(1175, 0.08, 0.1, 'square', 0.15); },
    shuffle() { this.tone(400, 0, 0.08, 'triangle', 0.08, 700); },
    newRule() { [0, 4, 7, 12].forEach((s, i) => this.tone(semi(this.pack.base, s), i * 0.07, 0.16)); },
    reward() { [0, 7, 12, 16, 19, 24].forEach((s, i) => this.tone(semi(this.pack.base, s), i * 0.06, 0.2, 'triangle', 0.18)); },
    best() { [0, 4, 7, 12, 7, 12].forEach((s, i) => this.tone(semi(this.pack.base, s), i * 0.09, 0.2)); },

    // ----- background music: a short generated loop, faster when the game is intense -----
    startMusic() {
      this.musicOn = true;
      if (this.musicTimer || !this.ctx) return;
      const bass = [0, 0, 7, 5, 3, 3, 10, 7], lead = [12, 15, 19, 15, 17, 15, 12, 10];
      const tick = () => {
        if (!this.musicOn || !this.ctx) { this.musicTimer = null; return; }
        const i = this.musicStep++ % 16, t = this.ctx.currentTime;
        if (this.settings.music && this.ctx.state === 'running') {
          const root0 = 110, wave = this.pack.music;
          const bn = bass[Math.floor(i / 2) % 8];
          if (i % 2 === 0) this.musicNote(semi(root0, bn), t, 0.22, wave, 0.5);
          if (this.intense > 0 && i % 4 === 2) this.musicNote(semi(root0 * 2, lead[(i / 2 | 0) % 8]), t, 0.12, 'triangle', 0.25);
          if (i % 4 === 0) this.musicKick(t);
        }
        const bpmStep = this.intense > 1 ? 0.13 : this.intense > 0 ? 0.15 : 0.18;
        this.musicTimer = setTimeout(tick, bpmStep * 1000);
      };
      tick();
    },
    musicNote(f, t, dur, wave, vol) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = wave; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + dur + 0.02);
    },
    musicKick(t) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + 0.16);
    },
    stopMusic() { this.musicOn = false; if (this.musicTimer) { clearTimeout(this.musicTimer); this.musicTimer = null; } },
    setIntensity(level) { this.intense = level; },

    // the whole app pauses its sound when sent to the background
    suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); },

    vibrate(pattern) {
      if (!this.settings.vibrate) return;
      try { if (root.navigator && root.navigator.vibrate) root.navigator.vibrate(pattern); } catch (e) { /* not supported */ }
    }
  };
  CP.Audio = A;
  CP.SOUND_PACKS = PACKS;
})(typeof window !== 'undefined' ? window : globalThis);
