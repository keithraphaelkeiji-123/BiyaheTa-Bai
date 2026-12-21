// LOST ISLAND: sound, all made in code with the Web Audio API (original, no audio files needed).
// Ambience: ocean surf (louder near the coast), wind (stronger up high and in storms), birds and gulls by day,
// crickets and frogs at night, rain, thunder, a crackling campfire, and calm music that changes from day to night.
// Effects: footsteps that depend on the ground, jump, landing, splashes, picking things up, menu clicks.
export function createAudio() {
  let ctx = null, master = null, ocean = null, wind = null, windFilter = null, noiseBuf = null, birdTimer = 3, volume = 0.8, started = false;
  let rainG = null, fireG = null, musicG = null, musicBus = null, musicVol = 0.5, nightTimer = 1, gullTimer = 6, crackleT = 0, musicT = 0, chordI = 0, padNodes = [];

  function makeNoise(seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    // fade the loop point so it does not click
    const f = Math.min(2000, len >> 3);
    for (let i = 0; i < f; i++) { const t = i / f; d[i] *= t; d[len - 1 - i] *= t; }
    return buf;
  }
  function loop(buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; return s; }

  function start() {
    if (started) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); started = true;
    master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
    noiseBuf = makeNoise(2, false);
    // ocean: brown noise, low-passed, with a slow swell in volume (waves rolling in)
    const surf = loop(makeNoise(6, true)), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    ocean = ctx.createGain(); ocean.gain.value = 0;
    const swell = ctx.createGain(); swell.gain.value = 0.6;
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.11; lfoG.gain.value = 0.4;
    lfo.connect(lfoG); lfoG.connect(swell.gain);
    surf.connect(lp); lp.connect(swell); swell.connect(ocean); ocean.connect(master);
    surf.start(); lfo.start();
    // wind: band-passed noise with a wandering pitch
    const wn = loop(makeNoise(5, false)); windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 500; windFilter.Q.value = 0.7;
    wind = ctx.createGain(); wind.gain.value = 0;
    wn.connect(windFilter); windFilter.connect(wind); wind.connect(master); wn.start();
    // rain: bright hiss plus a softer patter
    const rn = loop(makeNoise(4, false)), rf = ctx.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 1800;
    rainG = ctx.createGain(); rainG.gain.value = 0; rn.connect(rf); rf.connect(rainG); rainG.connect(master); rn.start();
    // campfire: a low roar (crackles are added as short clicks)
    const fn = loop(makeNoise(3, true)), ff = ctx.createBiquadFilter(); ff.type = 'lowpass'; ff.frequency.value = 300;
    fireG = ctx.createGain(); fireG.gain.value = 0; fn.connect(ff); ff.connect(fireG); fireG.connect(master); fn.start();
    // music: its own volume, through a soft echo so the notes hang in the air
    musicG = ctx.createGain(); musicG.gain.value = musicVol * 0.5; musicG.connect(master);
    musicBus = ctx.createGain(); musicBus.connect(musicG);
    const delay = ctx.createDelay(2), fb = ctx.createGain(), wet = ctx.createBiquadFilter();
    delay.delayTime.value = 0.42; fb.gain.value = 0.38; wet.type = 'lowpass'; wet.frequency.value = 2200;
    musicBus.connect(delay); delay.connect(wet); wet.connect(fb); fb.connect(delay); wet.connect(musicG);
  }

  // ---------- calm music: soft chords and a slow melody, made up as it plays ----------
  // day: a warm major pentatonic; night: a darker minor one. Notes as frequencies (Hz).
  const DAY_CHORDS = [[196, 247, 294, 392], [175, 220, 262, 349], [220, 262, 330, 440], [165, 196, 247, 330]];
  const NIGHT_CHORDS = [[147, 175, 220, 294], [131, 165, 196, 262], [117, 147, 175, 233], [131, 156, 196, 262]];
  const DAY_SCALE = [392, 440, 494, 587, 659, 784, 880], NIGHT_SCALE = [294, 349, 392, 440, 523, 587, 698];
  function pad(freqs, dur) {
    const t = ctx.currentTime;
    for (const n of padNodes) { try { n.g.gain.setTargetAtTime(0.0001, t, 1.2); n.o.stop(t + 5); } catch (e) { /* already stopped */ } }
    padNodes = freqs.map((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 10;
      lp.type = 'lowpass'; lp.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.022, t + 2.5);
      o.connect(lp); lp.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + 6);
      return { o, g };
    });
  }
  function note(freq, when) {
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 2.4);
  }
  function music(dt, night, storm) {
    musicT -= dt;
    if (musicT > 0) return;
    const bar = 9.6;                                    // a new chord every bar, a few notes over it
    musicT = bar;
    const chords = night > 0.5 ? NIGHT_CHORDS : DAY_CHORDS, scale = night > 0.5 ? NIGHT_SCALE : DAY_SCALE;
    pad(chords[chordI++ % chords.length], bar);
    if (storm > 0.5) return;                           // in a storm, only the low chords under the thunder
    const n = 2 + Math.floor(Math.random() * 4);
    let k = Math.floor(Math.random() * scale.length);
    for (let i = 0; i < n; i++) { note(scale[k], 1.2 + i * (1.2 + Math.random() * 1.2)); k = Math.max(0, Math.min(scale.length - 1, k + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2)))); }
  }
  // night creatures
  function cricket(pan) {
    const f = 4200 + Math.random() * 900;
    for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) {
      const t = ctx.currentTime + i * 0.055, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.012, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      o.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master); o.start(t); o.stop(t + 0.05);
    }
  }
  function frog(pan) {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o.type = 'square'; o.frequency.setValueAtTime(150 + Math.random() * 60, t); o.frequency.exponentialRampToValueAtTime(95, t + 0.18);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(lp); lp.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master); o.start(t); o.stop(t + 0.25);
  }
  function gull(pan) {
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
      const t = ctx.currentTime + i * 0.28, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.2);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.025, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(bp); bp.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master); o.start(t); o.stop(t + 0.25);
    }
  }

  function burst({ freq = 800, type = 'lowpass', q = 0.8, dur = 0.08, gain = 0.3, sweep = 0, pan = 0 } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * sweep), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    s.connect(f); f.connect(g);
    if (p) { p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function tone(freq, dur, gain, type = 'sine', when = 0, slide = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function bird(pan) {
    if (!ctx) return;
    const base = 2200 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + i * (0.09 + Math.random() * 0.06), o = ctx.createOscillator(), g = ctx.createGain();
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), t); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), t + 0.07);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      o.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master);
      o.start(t); o.stop(t + 0.1);
    }
  }

  const STEP = {
    sand: { freq: 900, type: 'lowpass', dur: 0.11, gain: 0.22 },
    grass: { freq: 2600, type: 'bandpass', q: 0.6, dur: 0.07, gain: 0.18 },
    dirt: { freq: 700, type: 'lowpass', dur: 0.07, gain: 0.25 },
    rock: { freq: 3200, type: 'highpass', dur: 0.04, gain: 0.2 },
    water: { freq: 1400, type: 'lowpass', dur: 0.18, gain: 0.26, sweep: 0.4 }
  };

  return {
    start,
    setVolume(v) { volume = v; if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); },
    setMusic(v) { musicVol = v; if (musicG) musicG.gain.setTargetAtTime(v * 0.5, ctx.currentTime, 0.3); },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
    /**
     * coast: 0..1 how close the ocean is; height: metres above sea; inland: 0..1 trees around;
     * day / night 0..1; rain, wind, storm 0..1 (weather); fire: 0..1 how close a campfire is
     */
    ambience(dt, { coast, height, inland, day = 1, night = 0, rain = 0, wind: gust = 0.25, storm = 0, fire = 0 }) {
      if (!ctx) return;
      const t = ctx.currentTime;
      ocean.gain.setTargetAtTime((0.06 + coast * 0.34) * (1 + storm * 0.5), t, 0.5);
      wind.gain.setTargetAtTime(0.025 + Math.min(1, Math.max(0, height) / 60) * 0.12 + gust * 0.1, t, 0.8);
      windFilter.frequency.setTargetAtTime(380 + gust * 220 + Math.sin(t * 0.13) * 140 + Math.sin(t * 0.37) * 80, t, 0.5);
      rainG.gain.setTargetAtTime(rain * 0.16, t, 0.8);
      fireG.gain.setTargetAtTime(fire * 0.12, t, 0.4);
      crackleT -= dt;
      if (fire > 0.05 && crackleT <= 0) { burst({ freq: 2500 + Math.random() * 2500, type: 'bandpass', q: 2, dur: 0.03, gain: 0.08 * fire, pan: (Math.random() - 0.5) * 0.6 }); crackleT = 0.05 + Math.random() * 0.35; }
      // daytime: birds in the trees, gulls by the sea (quiet in the rain)
      birdTimer -= dt;
      if (birdTimer <= 0) { if (day > 0.4 && rain < 0.4) bird(Math.random() * 1.6 - 0.8); birdTimer = (2.5 + Math.random() * 6) * (1.4 - inland * 0.8); }
      gullTimer -= dt;
      if (gullTimer <= 0) { if (day > 0.4 && rain < 0.5 && coast > 0.4) gull(Math.random() * 1.6 - 0.8); gullTimer = 6 + Math.random() * 12; }
      // night: crickets everywhere, frogs near water and in the jungle
      nightTimer -= dt;
      if (nightTimer <= 0) {
        if (night > 0.5 && rain < 0.7) { cricket(Math.random() * 1.6 - 0.8); if (Math.random() < 0.25 + inland * 0.2) frog(Math.random() * 1.6 - 0.8); }
        nightTimer = 0.25 + Math.random() * 0.9;
      }
      music(dt, night, storm);
    },
    step(surface) { const s = STEP[surface] || STEP.sand; burst({ ...s, freq: s.freq * (0.85 + Math.random() * 0.3), pan: (Math.random() - 0.5) * 0.2 }); },
    jump() { burst({ freq: 600, type: 'bandpass', dur: 0.12, gain: 0.12, sweep: 2 }); },
    land(hard) { burst({ freq: 320, type: 'lowpass', dur: 0.16, gain: 0.25 + hard * 0.25 }); },
    splash() { burst({ freq: 2200, type: 'lowpass', dur: 0.45, gain: 0.35, sweep: 0.25 }); burst({ freq: 700, type: 'bandpass', dur: 0.3, gain: 0.2 }); },
    swimStroke() { burst({ freq: 1600, type: 'lowpass', dur: 0.3, gain: 0.14, sweep: 0.35 }); },
    pickup() { tone(660, 0.18, 0.12, 'sine'); tone(990, 0.26, 0.1, 'sine', 0.08); burst({ freq: 1800, type: 'bandpass', dur: 0.06, gain: 0.08 }); },
    page() { burst({ freq: 3500, type: 'highpass', dur: 0.18, gain: 0.08, sweep: 0.6 }); tone(392, 0.6, 0.06, 'triangle', 0.05); tone(523, 0.8, 0.05, 'triangle', 0.25); },
    click() { tone(880, 0.05, 0.05, 'triangle'); },
    rustle() { for (let i = 0; i < 4; i++) setTimeout(() => burst({ freq: 3000 + Math.random() * 1500, type: 'bandpass', q: 0.5, dur: 0.12, gain: 0.12, pan: (Math.random() - 0.5) * 0.4 }), i * 70); },
    crack() { burst({ freq: 1200, type: 'bandpass', q: 2, dur: 0.07, gain: 0.35 }); setTimeout(() => burst({ freq: 500, type: 'lowpass', dur: 0.12, gain: 0.25 }), 90); },
    eat() { for (let i = 0; i < 3; i++) setTimeout(() => burst({ freq: 1800 + Math.random() * 800, type: 'bandpass', q: 1.2, dur: 0.06, gain: 0.16 }), i * 140); },
    gulp() { for (let i = 0; i < 3; i++) setTimeout(() => { tone(220 + i * 30, 0.12, 0.08, 'sine', 0, 0.6); burst({ freq: 900, type: 'lowpass', dur: 0.1, gain: 0.1 }); }, i * 260); },
    knock() { tone(140, 0.18, 0.2, 'triangle', 0, 0.7); burst({ freq: 700, type: 'bandpass', q: 3, dur: 0.08, gain: 0.25 }); setTimeout(() => burst({ freq: 300, type: 'lowpass', dur: 0.2, gain: 0.3 }), 420); },
    hurt() { burst({ freq: 260, type: 'lowpass', dur: 0.25, gain: 0.4 }); tone(180, 0.25, 0.08, 'sawtooth', 0, 0.6); },
    sizzle() { for (let i = 0; i < 10; i++) setTimeout(() => burst({ freq: 5000 + Math.random() * 3000, type: 'highpass', dur: 0.2, gain: 0.05 }), i * 230); },
    craft() { for (let i = 0; i < 3; i++) setTimeout(() => burst({ freq: 900 + i * 300, type: 'bandpass', q: 2, dur: 0.06, gain: 0.2 }), i * 180); },
    // stage 4: discovering a place, a carved stone waking up (soft rising notes); the ruins door grinding open
    chime() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.9, 0.05, 'sine', i * 0.12)); tone(262, 1.6, 0.04, 'triangle', 0); },
    rumble() { for (let i = 0; i < 14; i++) setTimeout(() => burst({ freq: 90 + Math.random() * 60, type: 'lowpass', dur: 0.4, gain: 0.35 }), i * 180); tone(55, 2.6, 0.12, 'sawtooth', 0, 0.8); },
    /** a thunderclap after `delay` seconds (light travels faster than sound) */
    thunder(delay = 1) { setTimeout(() => { burst({ freq: 180, type: 'lowpass', dur: 0.5, gain: 0.5 }); for (let i = 0; i < 10; i++) setTimeout(() => burst({ freq: 60 + Math.random() * 90, type: 'lowpass', dur: 0.7, gain: 0.45 - i * 0.035 }), 120 + i * 160 + Math.random() * 80); }, delay * 1000); },
    // danger: a boar's grunt and squeal, a snake's hiss, the shark's warning
    grunt() { for (let i = 0; i < 3; i++) setTimeout(() => { tone(95 + Math.random() * 20, 0.16, 0.22, 'sawtooth', 0, 0.7); burst({ freq: 400, type: 'lowpass', dur: 0.14, gain: 0.25 }); }, i * 190); },
    squeal() { tone(900, 0.35, 0.12, 'sawtooth', 0, 1.4); tone(1300, 0.25, 0.06, 'square', 0.05, 0.7); },
    hiss() { burst({ freq: 6000, type: 'highpass', dur: 0.9, gain: 0.16, sweep: 0.8 }); },
    danger() { tone(110, 0.6, 0.12, 'sawtooth', 0, 0.9); tone(116, 0.6, 0.1, 'sawtooth', 0.35, 0.9); },
    warn() { tone(520, 0.12, 0.06, 'triangle'); tone(390, 0.2, 0.06, 'triangle', 0.12); },
    get running() { return !!ctx && ctx.state === 'running'; }
  };
}
